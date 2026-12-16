import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import {
  ArrowLeftIcon,
  ArrowUUpLeftIcon,
  CheckIcon,
  HandGrabbingIcon,
  MagnifyingGlassIcon,
  PencilSimpleIcon,
  PlayIcon,
  ProhibitIcon,
  SignOutIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { ApiError } from "../../lib/api";
import { useUser } from "../../lib/auth";
import {
  useAssign,
  useChangeStatus,
  useComment,
  useDeleteTicket,
  usePeople,
  useTicket,
  useUpdateTicket,
} from "../../lib/queries";
import {
  CATEGORIES,
  CATEGORY_LABEL,
  PRIORITIES,
  PRIORITY_LABEL,
  ROLE_LABEL,
  describeEvent,
  fullDate,
  ticketRef,
  timeAgo,
  transitionLabel,
} from "../../lib/format";
import type { Category, Me, Priority, TicketDetail, TicketStatus, TimelineItem } from "../../lib/types";
import { Button, ButtonLink, Dialog, EmptyState, ErrorState, Field, Input, Kbd, Select, Skeleton, Textarea } from "../../components/ui";
import { Avatar, CategoryChip, CategoryIcon, PriorityTag, StatusBadge } from "../../components/ticket-bits";
import { useTitle } from "./shell";

function errorMessage(e: unknown) {
  return e instanceof Error ? e.message : "That didn't work. Please try again.";
}

export function TicketPage() {
  const { id: raw } = useParams();
  const id = Number(raw);
  const query = useTicket(id);
  useTitle(query.data ? `${ticketRef(id)} ${query.data.ticket.title}` : "Request");

  if (!Number.isInteger(id) || id <= 0 || (query.error instanceof ApiError && query.error.status === 404)) {
    return (
      <div data-testid="ticket-not-found">
        <EmptyState
          icon={<MagnifyingGlassIcon className="size-6" weight="bold" />}
          title="We couldn't find that request"
          body="It may have been removed, or it belongs to a room you're not part of."
          action={<ButtonLink to="/app/tickets">Back to requests</ButtonLink>}
        />
      </div>
    );
  }
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  if (query.isPending)
    return (
      <div className="space-y-6" aria-busy="true">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-12 w-3/4" />
        <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  return <TicketView detail={query.data} />;
}

function TicketView({ detail }: { detail: TicketDetail }) {
  const me = useUser();
  const t = detail.ticket;
  const p = detail.permissions;
  const [editing, setEditing] = useState(false);

  return (
    <article data-testid="ticket-detail" data-status={t.status}>
      <Link to="/app/tickets" className="mb-6 inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
        <ArrowLeftIcon className="size-3.5" aria-hidden /> Requests
      </Link>

      <header className="mb-10">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] text-muted">
          <span className="font-mono">{ticketRef(t.id)}</span>
          <span aria-hidden>·</span>
          <span>Room {t.room.number}</span>
          <span aria-hidden>·</span>
          <CategoryChip category={t.category} />
        </div>
        <h1 className="mt-3 max-w-[30ch] text-[clamp(1.8rem,3.6vw,2.7rem)] font-semibold leading-[1.04] tracking-[-0.045em] text-balance">
          {t.title}
        </h1>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <span data-testid="ticket-status" aria-live="polite" className="inline-flex">
            <motion.span
              key={t.status}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: "spring", stiffness: 500, damping: 30 }}
            >
              <StatusBadge status={t.status} />
            </motion.span>
          </span>
          <PriorityTag priority={t.priority} />
        </div>
        <Actions detail={detail} me={me} onEdit={() => setEditing(true)} />
      </header>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-14">
        <div className="min-w-0">
          <section aria-label="Description" className="rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-3">
              <Avatar user={t.reporter} size={30} />
              <div className="text-[13.5px]">
                <span className="font-medium">{t.reporter.displayName}</span>
                <span className="text-muted"> reported this </span>
                <time dateTime={t.createdAt} title={fullDate(t.createdAt)} className="text-muted">
                  {timeAgo(t.createdAt)}
                </time>
              </div>
            </div>
            <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-ink-2" data-testid="ticket-description">
              {detail.description}
            </p>
          </section>

          <Timeline items={detail.timeline.filter((i) => !(i.kind === "EVENT" && i.eventType === "CREATED"))} />
          {p.canComment && <Composer ticketId={t.id} />}
        </div>

        <Sidebar detail={detail} me={me} />
      </div>

      {editing && <EditDialog detail={detail} onClose={() => setEditing(false)} />}
    </article>
  );
}

/* --------------------------------------------------------------- actions */

const TRANSITION_ICON: Partial<Record<TicketStatus, ReactNode>> = {
  IN_PROGRESS: <PlayIcon className="size-4" weight="fill" />,
  RESOLVED: <CheckIcon className="size-4" weight="bold" />,
  CANCELLED: <ProhibitIcon className="size-4" />,
  OPEN: <ArrowUUpLeftIcon className="size-4" />,
};

function Actions({ detail, me, onEdit }: { detail: TicketDetail; me: Me; onEdit: () => void }) {
  const t = detail.ticket;
  const p = detail.permissions;
  const change = useChangeStatus(t.id);
  const assign = useAssign(t.id);
  const [confirm, setConfirm] = useState<TicketStatus | null>(null);
  const [pending, setPending] = useState<TicketStatus | null>(null);

  const mine = t.assignee?.id === me.id;
  const order: TicketStatus[] = ["IN_PROGRESS", "RESOLVED", "OPEN", "CANCELLED"];
  const transitions = order.filter((s) => p.transitions.includes(s));

  function go(status: TicketStatus, note?: string) {
    setPending(status);
    change.mutate(
      { status, note: note?.trim() || undefined },
      {
        onSuccess: () => {
          setConfirm(null);
          toast.success(
            status === "RESOLVED" ? "Marked resolved" : status === "IN_PROGRESS" ? "You're on it" : status === "CANCELLED" ? "Request cancelled" : "Moved back to open",
          );
        },
        onError: (e) => toast.error(errorMessage(e)),
        onSettled: () => setPending(null),
      },
    );
  }

  const hasAny = transitions.length > 0 || p.canClaim || p.canEdit;
  if (!hasAny) return null;

  return (
    <div className="mt-7 flex flex-wrap items-center gap-2" data-testid="ticket-actions">
      {p.canClaim && !mine && !t.assignee && (
        <Button
          variant="accent"
          loading={assign.isPending}
          icon={<HandGrabbingIcon className="size-4" weight="bold" />}
          onClick={() =>
            assign.mutate(me.id, {
              onSuccess: () => toast.success("It's yours", { description: "You're now assigned to this request." }),
              onError: (e) => toast.error(errorMessage(e)),
            })
          }
        >
          Pick this up
        </Button>
      )}
      {transitions.map((s, i) => {
        const needsConfirm = s === "RESOLVED" || s === "CANCELLED";
        const primary = i === 0 && s !== "CANCELLED";
        return (
          <Button
            key={s}
            variant={s === "CANCELLED" ? "ghost" : primary ? "primary" : "secondary"}
            loading={pending === s}
            disabled={pending !== null}
            icon={TRANSITION_ICON[s]}
            onClick={() => (needsConfirm ? setConfirm(s) : go(s))}
          >
            {transitionLabel(t.status, s)}
          </Button>
        );
      })}
      {p.canClaim && mine && (
        <Button
          variant="ghost"
          loading={assign.isPending}
          icon={<SignOutIcon className="size-4" />}
          onClick={() => assign.mutate(null, { onSuccess: () => toast("You stepped off this request"), onError: (e) => toast.error(errorMessage(e)) })}
        >
          Step off
        </Button>
      )}
      {p.canEdit && (
        <Button variant="ghost" icon={<PencilSimpleIcon className="size-4" />} onClick={onEdit}>
          Edit
        </Button>
      )}

      <ConfirmTransition
        status={confirm}
        busy={change.isPending}
        error={change.error}
        onClose={() => {
          setConfirm(null);
          change.reset();
        }}
        onConfirm={(note) => confirm && go(confirm, note)}
      />
    </div>
  );
}

function ConfirmTransition({
  status,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  status: TicketStatus | null;
  busy: boolean;
  error: unknown;
  onClose: () => void;
  onConfirm: (note: string) => void;
}) {
  const [note, setNote] = useState("");
  const resolving = status === "RESOLVED";
  const fieldError = error instanceof ApiError ? error.fieldErrors.note : undefined;
  return (
    <Dialog
      open={status !== null}
      onClose={() => {
        setNote("");
        onClose();
      }}
      title={resolving ? "Mark this as resolved?" : "Cancel this request?"}
      description={
        resolving
          ? "The reporter gets to see what was done. A short note saves a lot of follow-up questions."
          : "Cancelled requests drop out of the queue. You can restore it later if you change your mind."
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onConfirm(note);
        }}
        className="flex flex-col gap-5"
      >
        <Field label={resolving ? "What was done? (optional)" : "Reason (optional)"} error={fieldError}>
          {({ id, describedBy, invalid }) => (
            <Textarea
              id={id}
              rows={3}
              value={note}
              maxLength={2000}
              onChange={(e) => setNote(e.target.value)}
              placeholder={resolving ? "Replaced the washer under the sink." : "Fixed itself after a reset."}
              aria-describedby={describedBy}
              aria-invalid={invalid}
              autoFocus
            />
          )}
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Never mind
          </Button>
          <Button type="submit" variant={resolving ? "primary" : "danger"} loading={busy}>
            {resolving ? "Mark resolved" : "Cancel request"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/* -------------------------------------------------------------- timeline */

function Timeline({ items }: { items: TimelineItem[] }) {
  if (items.length === 0)
    return <p className="mt-8 px-1 text-[14px] text-muted">No updates yet. Anything the crew does will show up here.</p>;
  return (
    <section aria-label="Activity" className="mt-10">
      <h2 className="mb-5 text-[15px] font-semibold tracking-tight">Activity</h2>
      <ol className="relative space-y-5 before:absolute before:bottom-2 before:left-[13px] before:top-2 before:w-px before:bg-line" data-testid="timeline">
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <motion.li
              key={item.id}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="relative flex gap-4"
            >
              {item.kind === "COMMENT" ? <CommentItem item={item} /> : <EventItem item={item} />}
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
    </section>
  );
}

function EventItem({ item }: { item: TimelineItem }) {
  const statusTo = item.eventType === "STATUS_CHANGED" ? (item.to as TicketStatus) : null;
  return (
    <>
      <span className="relative z-10 grid size-[27px] shrink-0 place-items-center rounded-full border border-line bg-bg">
        <span className={"size-2 rounded-full " + (statusTo === "RESOLVED" ? "bg-accent ring-1 ring-ink/30" : "bg-line-strong")} />
      </span>
      <p className="pt-1 text-[13.5px] text-muted" data-testid="timeline-event">
        <span className="font-medium text-ink">{item.actor.displayName}</span> {describeEvent(item)}{" "}
        <time dateTime={item.createdAt} title={fullDate(item.createdAt)}>
          · {timeAgo(item.createdAt)}
        </time>
      </p>
    </>
  );
}

function CommentItem({ item }: { item: TimelineItem }) {
  return (
    <>
      <span className="relative z-10">
        <Avatar user={item.actor} size={27} />
      </span>
      <div className="min-w-0 flex-1 rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3" data-testid="timeline-comment">
        <p className="text-[13px]">
          <span className="font-medium">{item.actor.displayName}</span>
          {item.actor.role !== "RESIDENT" && (
            <span className="ml-2 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-muted">{ROLE_LABEL[item.actor.role]}</span>
          )}
          <time className="ml-2 text-muted" dateTime={item.createdAt} title={fullDate(item.createdAt)}>
            {timeAgo(item.createdAt)}
          </time>
        </p>
        <p className="mt-1.5 whitespace-pre-wrap text-[14.5px] leading-relaxed text-ink-2">{item.body}</p>
      </div>
    </>
  );
}

function Composer({ ticketId }: { ticketId: number }) {
  const me = useUser();
  const comment = useComment(ticketId);
  const [body, setBody] = useState("");

  function submit(e?: FormEvent) {
    e?.preventDefault();
    if (!body.trim() || comment.isPending) return;
    comment.mutate(body.trim(), {
      onSuccess: () => setBody(""),
      onError: (err) => toast.error(errorMessage(err)),
    });
  }

  return (
    <form onSubmit={submit} className="mt-6 flex gap-4" aria-label="Add a comment">
      <Avatar user={me} size={27} className="mt-2" />
      <div className="flex-1 rounded-[var(--radius-card)] border border-line-strong bg-surface transition-[border-color,box-shadow] focus-within:border-ink focus-within:shadow-[0_0_0_4px_var(--accent-soft)]">
        <label htmlFor="comment-body" className="sr-only">
          Comment
        </label>
        <textarea
          id="comment-body"
          rows={3}
          value={body}
          maxLength={2000}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
          }}
          placeholder="Add an update or ask a question"
          className="block w-full resize-none rounded-t-[var(--radius-card)] bg-transparent px-4 pt-3 text-[14.5px] leading-relaxed outline-none placeholder:text-muted/80"
        />
        <div className="flex items-center justify-between px-3 pb-3">
          <span className="hidden items-center gap-1 text-[12px] text-muted sm:inline-flex">
            <Kbd>Ctrl</Kbd>
            <Kbd>Enter</Kbd> to send
          </span>
          <Button type="submit" size="sm" disabled={!body.trim()} loading={comment.isPending} className="ml-auto">
            Comment
          </Button>
        </div>
      </div>
    </form>
  );
}

/* --------------------------------------------------------------- sidebar */

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3.5 text-[13.5px]">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}

function Sidebar({ detail, me }: { detail: TicketDetail; me: Me }) {
  const t = detail.ticket;
  const p = detail.permissions;
  const navigate = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const remove = useDeleteTicket();

  return (
    <aside className="flex flex-col gap-4 lg:sticky lg:top-10 lg:self-start">
      <dl className="divide-y divide-line rounded-[var(--radius-card)] border border-line bg-surface px-5">
        <Row label="Assignee">
          {p.canAssign ? (
            <AssigneeSelect detail={detail} />
          ) : t.assignee ? (
            <span className="inline-flex items-center gap-2" data-testid="assignee">
              <Avatar user={t.assignee} size={22} />
              {t.assignee.id === me.id ? "You" : t.assignee.displayName}
            </span>
          ) : (
            <span className="text-muted" data-testid="assignee">
              Nobody yet
            </span>
          )}
        </Row>
        <Row label="Room">{t.room.number}</Row>
        <Row label="Category">
          <span className="inline-flex items-center gap-1.5">
            <CategoryIcon category={t.category} className="size-4 text-muted" />
            {CATEGORY_LABEL[t.category]}
          </span>
        </Row>
        <Row label="Priority">{PRIORITY_LABEL[t.priority]}</Row>
        <Row label="Reported">
          <time dateTime={t.createdAt} title={fullDate(t.createdAt)}>
            {timeAgo(t.createdAt)}
          </time>
        </Row>
        {t.resolvedAt && (
          <Row label="Resolved">
            <time dateTime={t.resolvedAt} title={fullDate(t.resolvedAt)}>
              {timeAgo(t.resolvedAt)}
            </time>
          </Row>
        )}
      </dl>

      {p.canDelete && (
        <>
          <Button variant="ghost" size="sm" className="self-start text-danger" icon={<TrashIcon className="size-4" />} onClick={() => setConfirmDelete(true)}>
            Delete request
          </Button>
          <Dialog
            open={confirmDelete}
            onClose={() => setConfirmDelete(false)}
            title="Delete this request?"
            description="This removes the request and its whole history for everyone. It can't be undone."
          >
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
                Keep it
              </Button>
              <Button
                variant="danger"
                loading={remove.isPending}
                onClick={() =>
                  remove.mutate(t.id, {
                    onSuccess: () => {
                      toast.success(`Deleted ${ticketRef(t.id)}`);
                      navigate("/app/tickets", { replace: true });
                    },
                    onError: (e) => toast.error(errorMessage(e)),
                  })
                }
              >
                Delete for good
              </Button>
            </div>
          </Dialog>
        </>
      )}
    </aside>
  );
}

function AssigneeSelect({ detail }: { detail: TicketDetail }) {
  const t = detail.ticket;
  const techs = usePeople("TECHNICIAN");
  const assign = useAssign(t.id);
  return (
    <label className="block">
      <span className="sr-only">Assignee</span>
      <Select
        data-testid="assignee-select"
        value={t.assignee?.id ?? ""}
        disabled={assign.isPending || techs.isPending}
        onChange={(e) => {
          const v = e.target.value ? Number(e.target.value) : null;
          assign.mutate(v, {
            onSuccess: (d) => toast.success(d.ticket.assignee ? `Assigned to ${d.ticket.assignee.displayName}` : "Unassigned"),
            onError: (err) => toast.error(errorMessage(err)),
          });
        }}
        className="h-9 min-w-[150px] text-[13.5px]"
      >
        <option value="">Nobody yet</option>
        {techs.data?.map((p) => (
          <option key={p.id} value={p.id}>
            {p.displayName}
          </option>
        ))}
      </Select>
    </label>
  );
}

/* ------------------------------------------------------------------ edit */

function EditDialog({ detail, onClose }: { detail: TicketDetail; onClose: () => void }) {
  const t = detail.ticket;
  const update = useUpdateTicket(t.id);
  const [form, setForm] = useState({ title: t.title, description: detail.description, category: t.category, priority: t.priority });
  const fe = update.error instanceof ApiError ? update.error.fieldErrors : {};

  return (
    <Dialog open onClose={onClose} title="Edit request">
      <form
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          update.mutate(
            { ...form, title: form.title.trim(), description: form.description.trim() },
            {
              onSuccess: () => {
                toast.success("Changes saved");
                onClose();
              },
            },
          );
        }}
      >
        {update.error && Object.keys(fe).length === 0 && (
          <p role="alert" className="rounded-[14px] bg-danger-soft px-4 py-3 text-[14px] text-danger">
            {errorMessage(update.error)}
          </p>
        )}
        <Field label="Title" error={fe.title}>
          {({ id, describedBy, invalid }) => (
            <Input id={id} value={form.title} maxLength={120} onChange={(e) => setForm({ ...form, title: e.target.value })} aria-describedby={describedBy} aria-invalid={invalid} />
          )}
        </Field>
        <Field label="Description" error={fe.description}>
          {({ id, describedBy, invalid }) => (
            <Textarea id={id} rows={5} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} aria-describedby={describedBy} aria-invalid={invalid} />
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category">
            {({ id }) => (
              <Select id={id} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as Category })}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABEL[c]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Priority">
            {({ id }) => (
              <Select id={id} value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_LABEL[p]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Discard
          </Button>
          <Button type="submit" loading={update.isPending}>
            Save changes
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
