import { clsx } from "clsx";
import { Link } from "react-router";
import {
  ArmchairIcon,
  BroomIcon,
  BugIcon,
  ChatCircleIcon,
  DotsThreeOutlineIcon,
  DropIcon,
  LightningIcon,
  LockKeyIcon,
  PlugIcon,
  ThermometerIcon,
  WifiHighIcon,
  type Icon,
} from "@phosphor-icons/react";
import type { Category, Priority, TicketStatus, TicketSummary, UserSummary } from "../lib/types";
import { CATEGORY_LABEL, PRIORITY_LABEL, STATUS_LABEL, initials, ticketRef, timeAgo } from "../lib/format";

export const CATEGORY_ICON: Record<Category, Icon> = {
  PLUMBING: DropIcon,
  ELECTRICAL: LightningIcon,
  HEATING_COOLING: ThermometerIcon,
  FURNITURE: ArmchairIcon,
  APPLIANCE: PlugIcon,
  INTERNET: WifiHighIcon,
  CLEANING: BroomIcon,
  PEST: BugIcon,
  SECURITY: LockKeyIcon,
  OTHER: DotsThreeOutlineIcon,
};

export function CategoryIcon({ category, className }: { category: Category; className?: string }) {
  const I = CATEGORY_ICON[category];
  return <I className={className} weight="duotone" aria-hidden />;
}

/** Status reads as a shape first (dot fill), colour second, so it survives greyscale and colour blindness. */
const STATUS_STYLE: Record<TicketStatus, { chip: string; dot: string }> = {
  OPEN: { chip: "border-line-strong bg-surface text-ink", dot: "border-[1.5px] border-ink bg-transparent" },
  IN_PROGRESS: {
    chip: "border-transparent bg-accent text-accent-ink",
    dot: "bg-accent-ink animate-[pulse-dot_1.8s_ease-in-out_infinite]",
  },
  RESOLVED: { chip: "border-transparent bg-ink text-bg", dot: "bg-accent" },
  CANCELLED: { chip: "border-line bg-surface-2 text-muted line-through decoration-1", dot: "bg-muted/60" },
};

export function StatusBadge({ status, className }: { status: TicketStatus; className?: string }) {
  const s = STATUS_STYLE[status];
  return (
    <span
      data-status={status}
      className={clsx(
        "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-medium",
        s.chip,
        className,
      )}
    >
      <span aria-hidden className={clsx("size-1.5 rounded-full", s.dot)} />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function PriorityTag({ priority, quiet }: { priority: Priority; quiet?: boolean }) {
  if (quiet && (priority === "NORMAL" || priority === "LOW")) return null;
  const bars = { LOW: 1, NORMAL: 2, HIGH: 3, URGENT: 3 }[priority];
  const urgent = priority === "URGENT";
  return (
    <span
      data-priority={priority}
      className={clsx(
        "inline-flex h-6 items-center gap-1.5 rounded-full px-2 text-[12px] font-medium",
        urgent ? "bg-danger-soft text-danger" : "text-muted",
      )}
    >
      <span aria-hidden className="flex items-end gap-[2px]">
        {[1, 2, 3].map((i) => (
          <span
            key={i}
            className={clsx("w-[3px] rounded-[1px]", i <= bars ? "bg-current" : "bg-current opacity-25")}
            style={{ height: 3 + i * 3 }}
          />
        ))}
      </span>
      {PRIORITY_LABEL[priority]}
    </span>
  );
}

const AVATAR_TONES = ["bg-accent text-accent-ink", "bg-ink text-bg", "bg-surface-2 text-ink ring-1 ring-line-strong"];

export function Avatar({
  user,
  size = 28,
  className,
}: {
  user: Pick<UserSummary, "displayName" | "id">;
  size?: number;
  className?: string;
}) {
  const tone = AVATAR_TONES[user.id % AVATAR_TONES.length];
  return (
    <span
      aria-hidden
      title={user.displayName}
      className={clsx("inline-grid shrink-0 place-items-center rounded-full font-semibold tracking-tight", tone, className)}
      style={{ width: size, height: size, fontSize: Math.max(10, size * 0.38) }}
    >
      {initials(user.displayName)}
    </span>
  );
}

export function CategoryChip({ category }: { category: Category }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] text-muted">
      <CategoryIcon category={category} className="size-4" />
      {CATEGORY_LABEL[category]}
    </span>
  );
}

/** One row in a ticket list. The whole row is a link; metadata is secondary. */
export function TicketRow({ ticket, showRoom = true }: { ticket: TicketSummary; showRoom?: boolean }) {
  return (
    <li>
      <Link
        to={`/app/tickets/${ticket.id}`}
        data-testid="ticket-row"
        data-ticket-id={ticket.id}
        className="group grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-1 rounded-[var(--radius-card)] px-3 py-3.5 transition-colors hover:bg-surface sm:px-4"
      >
        <span className="grid size-10 place-items-center rounded-full bg-surface-2 text-ink-2 transition-colors group-hover:bg-accent group-hover:text-accent-ink">
          <CategoryIcon category={ticket.category} className="size-5" />
        </span>
        <span className="min-w-0">
          <span className="flex items-center gap-2">
            <span className="truncate text-[15px] font-medium tracking-tight">{ticket.title}</span>
            <PriorityTag priority={ticket.priority} quiet />
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-muted">
            <span className="font-mono text-[12px]">{ticketRef(ticket.id)}</span>
            {showRoom && (
              <>
                <span aria-hidden>·</span>
                <span>Room {ticket.room.number}</span>
              </>
            )}
            <span aria-hidden>·</span>
            <span>{timeAgo(ticket.updatedAt)}</span>
            {ticket.commentCount > 0 && (
              <>
                <span aria-hidden>·</span>
                <span className="inline-flex items-center gap-1">
                  <ChatCircleIcon className="size-3.5" aria-hidden />
                  {ticket.commentCount}
                  <span className="sr-only">comments</span>
                </span>
              </>
            )}
          </span>
        </span>
        <span className="flex items-center gap-3">
          {ticket.assignee && (
            <span className="hidden sm:inline-flex">
              <Avatar user={ticket.assignee} size={24} />
              <span className="sr-only">Assigned to {ticket.assignee.displayName}</span>
            </span>
          )}
          <StatusBadge status={ticket.status} />
        </span>
      </Link>
    </li>
  );
}

/** Compact card for the board view. */
export function TicketCard({ ticket }: { ticket: TicketSummary }) {
  return (
    <Link
      to={`/app/tickets/${ticket.id}`}
      data-testid="ticket-card"
      className="block rounded-[var(--radius-card)] border border-line bg-surface p-4 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-line-strong"
    >
      <div className="flex items-center justify-between gap-2 text-[12px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <CategoryIcon category={ticket.category} className="size-4" />
          <span className="font-mono">{ticketRef(ticket.id)}</span>
        </span>
        <PriorityTag priority={ticket.priority} quiet />
      </div>
      <p className="mt-2.5 line-clamp-2 text-[14.5px] font-medium leading-snug tracking-tight">{ticket.title}</p>
      <div className="mt-4 flex items-center justify-between text-[12.5px] text-muted">
        <span>
          Room {ticket.room.number} · {timeAgo(ticket.updatedAt)}
        </span>
        {ticket.assignee ? <Avatar user={ticket.assignee} size={22} /> : <span className="text-[12px]">Unassigned</span>}
      </div>
    </Link>
  );
}
