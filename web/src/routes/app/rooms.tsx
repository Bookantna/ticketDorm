import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import {
  ArrowClockwiseIcon,
  CheckIcon,
  CopyIcon,
  DoorIcon,
  DoorOpenIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { ApiError } from "../../lib/api";
import { useUser } from "../../lib/auth";
import { useCreateRoom, useJoinRoom, useLeaveRoom, useRoom, useRooms, useRotateInvite } from "../../lib/queries";
import { formatInviteCode } from "../../lib/format";
import type { RoomView } from "../../lib/types";
import { Button, Dialog, EmptyState, ErrorState, Field, Input, Skeleton } from "../../components/ui";
import { Avatar } from "../../components/ticket-bits";
import { PageHeader, useTitle } from "./shell";

function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(formatInviteCode(code));
          setCopied(true);
          toast.success("Room code copied");
          setTimeout(() => setCopied(false), 1600);
        } catch {
          toast.error("Couldn't copy. Select the code and copy it manually.");
        }
      }}
      className="group inline-flex items-center gap-2.5 rounded-full border border-dashed border-line-strong bg-bg py-1.5 pl-4 pr-2 transition-colors hover:border-ink"
      aria-label={`Copy ${formatInviteCode(code)}`}
    >
      <span className="font-mono text-[15px] tracking-[0.14em]" data-testid="invite-code">
        {formatInviteCode(code)}
      </span>
      <span className="grid size-7 place-items-center rounded-full bg-surface-2 transition-colors group-hover:bg-accent group-hover:text-accent-ink">
        {copied ? <CheckIcon className="size-3.5" weight="bold" /> : <CopyIcon className="size-3.5" />}
      </span>
    </button>
  );
}

function JoinForm({ compact }: { compact?: boolean }) {
  const join = useJoinRoom();
  const [code, setCode] = useState("");
  const error = join.error instanceof ApiError ? join.error : null;

  function submit(e: FormEvent) {
    e.preventDefault();
    join.mutate(code.replace(/[^A-Z0-9]/gi, ""), {
      onSuccess: (room) => {
        toast.success(`Welcome to Room ${room.number}`);
        setCode("");
      },
    });
  }

  return (
    <form onSubmit={submit} className={compact ? "" : "rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-6"} noValidate>
      {!compact && (
        <>
          <h2 className="text-[17px] font-semibold tracking-tight">Join another room</h2>
          <p className="mt-1 text-[14px] text-muted">Moved, or share a second space? Enter its code.</p>
        </>
      )}
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-start">
        <Field label="Room code" error={error?.fieldErrors.inviteCode ?? error?.message} className="flex-1">
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              value={code}
              onChange={(e) => setCode(formatInviteCode(e.target.value).slice(0, 9))}
              placeholder="XXXX-XXXX"
              autoComplete="off"
              spellCheck={false}
              className="font-mono tracking-[0.14em]"
              aria-describedby={describedBy}
              aria-invalid={invalid}
            />
          )}
        </Field>
        <Button type="submit" loading={join.isPending} disabled={code.replace(/-/g, "").length < 8} className="sm:mt-[30px]">
          Join room
        </Button>
      </div>
    </form>
  );
}

/* --------------------------------------------------------------- resident */

function ResidentRooms() {
  const rooms = useRooms();
  const leave = useLeaveRoom();
  const [leaving, setLeaving] = useState<RoomView | null>(null);

  if (rooms.isPending) return <Skeleton className="h-56 w-full" />;
  if (rooms.isError) return <ErrorState error={rooms.error} onRetry={() => rooms.refetch()} />;

  if (rooms.data.length === 0)
    return (
      <div className="mx-auto max-w-lg">
        <EmptyState
          icon={<DoorOpenIcon className="size-6" weight="bold" />}
          title="Enter your room code"
          body="Your dorm office has a code for every room. Once you join, you'll see and report everything for that room."
          className="border-solid bg-surface"
          action={<div className="w-full min-w-[280px] text-left"><JoinForm compact /></div>}
        />
      </div>
    );

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        {rooms.data.map((r) => (
          <ResidentRoomCard key={r.id} room={r} onLeave={() => setLeaving(r)} />
        ))}
      </div>
      <JoinForm />
      <Dialog
        open={leaving !== null}
        onClose={() => setLeaving(null)}
        title={`Leave Room ${leaving?.number ?? ""}?`}
        description="You'll stop seeing this room's requests. Your past requests stay where they are, and you can rejoin with the code."
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setLeaving(null)}>
            Stay
          </Button>
          <Button
            variant="danger"
            loading={leave.isPending}
            onClick={() =>
              leaving &&
              leave.mutate(leaving.id, {
                onSuccess: () => {
                  toast(`You left Room ${leaving.number}`);
                  setLeaving(null);
                },
              })
            }
          >
            Leave room
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

function ResidentRoomCard({ room, onLeave }: { room: RoomView; onLeave: () => void }) {
  const detail = useRoom(room.id);
  return (
    <section className="flex flex-col rounded-[22px] border border-line bg-surface p-6" data-testid="room-card">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[13px] text-muted">{room.floor ?? "Room"}</p>
          <h2 className="mt-1 text-[44px] font-semibold leading-none tracking-[-0.05em]">{room.number}</h2>
        </div>
        <Link to={`/app/tickets?room=${room.id}&tab=active`} className="rounded-full bg-accent px-3 py-1 text-[13px] font-medium text-accent-ink">
          {room.openTickets} active
        </Link>
      </div>
      {room.description && <p className="mt-3 text-[14px] text-muted">{room.description}</p>}

      <div className="mt-6">
        <p className="mb-2 text-[13px] text-muted">Roommates join with this code</p>
        {room.inviteCode && <CopyCode code={room.inviteCode} />}
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-line pt-5">
        <div className="flex -space-x-2">
          {detail.data?.members?.slice(0, 5).map((m) => (
            <Avatar key={m.id} user={m} size={30} className="ring-2 ring-surface" />
          ))}
          <span className="ml-4 self-center pl-2 text-[13px] text-muted">
            {room.memberCount} {room.memberCount === 1 ? "resident" : "residents"}
          </span>
        </div>
        <Button variant="ghost" size="sm" onClick={onLeave}>
          Leave
        </Button>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ crew */

function CrewRooms({ staff }: { staff: boolean }) {
  const rooms = useRooms();
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);

  const filtered = (rooms.data ?? []).filter(
    (r) => !q || r.number.toLowerCase().includes(q.toLowerCase()) || (r.floor ?? "").toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative sm:w-72">
          <span className="sr-only">Find a room</span>
          <MagnifyingGlassIcon className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Find a room"
            className="h-10 w-full rounded-full border border-line-strong bg-surface pl-10 pr-4 text-[14px] outline-none focus:border-ink focus:shadow-[0_0_0_4px_var(--accent-soft)]"
          />
        </label>
        {staff && (
          <Button icon={<PlusIcon className="size-4" weight="bold" />} onClick={() => setCreating(true)}>
            Add room
          </Button>
        )}
      </div>

      {rooms.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      ) : rooms.isError ? (
        <ErrorState error={rooms.error} onRetry={() => rooms.refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={<DoorIcon className="size-6" weight="bold" />} title={q ? "No rooms match" : "No rooms yet"} body={q ? "Try another number." : "Add the first room to hand out codes."} />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {filtered.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => setOpenId(r.id)}
                data-testid="room-tile"
                className="flex h-full w-full flex-col rounded-[var(--radius-card)] border border-line bg-surface p-4 text-left transition-[border-color,transform] hover:-translate-y-0.5 hover:border-line-strong"
              >
                <span className="flex items-start justify-between">
                  <span className="text-[28px] font-semibold leading-none tracking-[-0.04em]">{r.number}</span>
                  {r.openTickets > 0 && (
                    <span className="rounded-full bg-accent px-2 py-0.5 text-[12px] font-medium text-accent-ink">{r.openTickets} active</span>
                  )}
                </span>
                <span className="mt-1 text-[13px] text-muted">{r.floor ?? "No floor set"}</span>
                <span className="mt-6 inline-flex items-center gap-1.5 text-[13px] text-muted">
                  <UsersIcon className="size-4" aria-hidden /> {r.memberCount} {r.memberCount === 1 ? "resident" : "residents"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {creating && <CreateRoomDialog onClose={() => setCreating(false)} onCreated={(id) => setOpenId(id)} />}
      {openId !== null && <RoomDialog id={openId} staff={staff} onClose={() => setOpenId(null)} />}
    </>
  );
}

function RoomDialog({ id, staff, onClose }: { id: number; staff: boolean; onClose: () => void }) {
  const room = useRoom(id);
  const rotate = useRotateInvite();
  const r = room.data;
  return (
    <Dialog open onClose={onClose} title={r ? `Room ${r.number}` : "Room"} description={r?.floor ?? undefined}>
      {room.isPending ? (
        <Skeleton className="h-40" />
      ) : room.isError ? (
        <ErrorState error={room.error} />
      ) : (
        r && (
          <div className="flex flex-col gap-6">
            {r.inviteCode && (
              <div>
                <p className="mb-2 text-[13px] font-medium">Room code</p>
                <div className="flex flex-wrap items-center gap-2">
                  <CopyCode code={r.inviteCode} />
                  {staff && (
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={rotate.isPending}
                      icon={<ArrowClockwiseIcon className="size-4" />}
                      onClick={() =>
                        rotate.mutate(r.id, {
                          onSuccess: () => {
                            room.refetch();
                            toast.success("New code issued", { description: "The old code no longer works." });
                          },
                        })
                      }
                    >
                      New code
                    </Button>
                  )}
                </div>
                <p className="mt-2 text-[12.5px] text-muted">Issue a new code if the old one got shared too widely. Current residents stay in.</p>
              </div>
            )}
            <div>
              <p className="mb-2 text-[13px] font-medium">Residents</p>
              {r.members && r.members.length > 0 ? (
                <ul className="divide-y divide-line rounded-[14px] border border-line" data-testid="room-members">
                  {r.members.map((m) => (
                    <li key={m.id} className="flex items-center gap-3 px-3.5 py-2.5 text-[14px]">
                      <Avatar user={m} size={26} />
                      <span className="flex-1">{m.displayName}</span>
                      <span className="font-mono text-[12px] text-muted">@{m.username}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[14px] text-muted">Nobody has joined yet.</p>
              )}
            </div>
            <Link
              to={`/app/tickets?room=${r.id}`}
              onClick={onClose}
              className="self-start text-[14px] font-medium underline decoration-line-strong underline-offset-4 hover:decoration-ink"
            >
              See this room's requests ({r.openTickets} active)
            </Link>
          </div>
        )
      )}
    </Dialog>
  );
}

function CreateRoomDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (id: number) => void }) {
  const create = useCreateRoom();
  const [form, setForm] = useState({ number: "", floor: "", description: "" });
  const error = create.error instanceof ApiError ? create.error : null;
  const fe = error?.fieldErrors ?? {};
  return (
    <Dialog open onClose={onClose} title="Add a room" description="It gets its own code straight away.">
      <form
        className="flex flex-col gap-5"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate(
            { number: form.number.trim(), floor: form.floor.trim() || undefined, description: form.description.trim() || undefined },
            {
              onSuccess: (room) => {
                toast.success(`Room ${room.number} added`);
                onClose();
                onCreated(room.id);
              },
            },
          );
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Room number" error={fe.number ?? (error?.code === "room_exists" ? error.message : undefined)}>
            {({ id, describedBy, invalid }) => (
              <Input id={id} name="number" value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} placeholder="405" aria-describedby={describedBy} aria-invalid={invalid} autoFocus />
            )}
          </Field>
          <Field label="Floor (optional)" error={fe.floor}>
            {({ id, describedBy, invalid }) => (
              <Input id={id} name="floor" value={form.floor} onChange={(e) => setForm({ ...form, floor: e.target.value })} placeholder="4th floor" aria-describedby={describedBy} aria-invalid={invalid} />
            )}
          </Field>
        </div>
        <Field label="Notes (optional)" error={fe.description}>
          {({ id, describedBy, invalid }) => (
            <Input id={id} name="description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Corner room, two beds" aria-describedby={describedBy} aria-invalid={invalid} />
          )}
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Discard
          </Button>
          <Button type="submit" loading={create.isPending} disabled={!form.number.trim()}>
            Add room
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function Rooms() {
  useTitle("Rooms");
  const me = useUser();
  const crew = me.role !== "RESIDENT";
  return (
    <>
      <PageHeader
        title={crew ? "Rooms" : me.rooms.length > 1 ? "Your rooms" : "Your room"}
        subtitle={crew ? "Every room in the building, its residents and its code." : "Share the code with roommates so they can join."}
      />
      {crew ? <CrewRooms staff={me.role === "STAFF"} /> : <ResidentRooms />}
    </>
  );
}
