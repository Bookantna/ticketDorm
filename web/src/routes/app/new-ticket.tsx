import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { ArrowLeftIcon, DoorOpenIcon, PaperPlaneTiltIcon } from "@phosphor-icons/react";
import { ApiError } from "../../lib/api";
import { useUser } from "../../lib/auth";
import { useCreateTicket, useRooms } from "../../lib/queries";
import { CATEGORIES, CATEGORY_LABEL, PRIORITIES, PRIORITY_HINT, PRIORITY_LABEL, ticketRef } from "../../lib/format";
import type { Category, Priority } from "../../lib/types";
import { Button, ButtonLink, EmptyState, Field, Input, Select, Textarea } from "../../components/ui";
import { CategoryIcon } from "../../components/ticket-bits";
import { PageHeader, useTitle } from "./shell";

export function NewTicket() {
  useTitle("New request");
  const me = useUser();
  const navigate = useNavigate();
  const crew = me.role !== "RESIDENT";
  const rooms = useRooms();
  const create = useCreateTicket();

  const roomOptions = crew ? (rooms.data ?? []).map((r) => ({ id: r.id, number: r.number })) : me.rooms;

  const [category, setCategory] = useState<Category | null>(null);
  const [priority, setPriority] = useState<Priority>("NORMAL");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [roomId, setRoomId] = useState<number | null>(me.rooms[0]?.id ?? null);
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});

  if (!crew && me.rooms.length === 0) {
    return (
      <>
        <PageHeader title="New request" />
        <EmptyState
          icon={<DoorOpenIcon className="size-6" weight="bold" />}
          title="Join your room first"
          body="Requests are tied to a room so the crew knows where to go. Enter the code from your dorm office to get started."
          action={<ButtonLink to="/app/rooms">Enter a room code</ButtonLink>}
        />
      </>
    );
  }

  const serverErrors = create.error instanceof ApiError ? create.error.fieldErrors : {};
  const err = (k: string) => clientErrors[k] ?? serverErrors[k];
  const formError =
    create.error instanceof ApiError && Object.keys(create.error.fieldErrors).length === 0 ? create.error.message : null;

  function submit(e: FormEvent) {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (!category) errors.category = "Pick what kind of problem this is";
    if (title.trim().length < 3) errors.title = "Give it a short title, at least 3 characters";
    if (!description.trim()) errors.description = "Describe what's going on";
    if (!roomId) errors.roomId = "Pick a room";
    setClientErrors(errors);
    if (Object.keys(errors).length) {
      const first = Object.keys(errors)[0];
      document.querySelector<HTMLElement>(`[data-field="${first}"] input, [data-field="${first}"] textarea, [data-field="${first}"] select, [data-field="${first}"] [role=radio]`)?.focus();
      return;
    }
    create.mutate(
      { title: title.trim(), description: description.trim(), category: category!, priority, roomId: roomId! },
      {
        onSuccess: (d) => {
          toast.success(`Request ${ticketRef(d.ticket.id)} sent`, { description: "The crew can see it now." });
          navigate(`/app/tickets/${d.ticket.id}`);
        },
      },
    );
  }

  return (
    <>
      <Link to="/app/tickets" className="mb-6 inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
        <ArrowLeftIcon className="size-3.5" aria-hidden /> Requests
      </Link>
      <PageHeader title="What needs fixing?" subtitle="A few details help the crew show up with the right tools." />

      <form onSubmit={submit} noValidate className="grid gap-10 lg:grid-cols-[1fr_300px] lg:gap-14">
        <div className="flex flex-col gap-8">
          {formError && (
            <p role="alert" className="rounded-[14px] bg-danger-soft px-4 py-3 text-[14px] text-danger">
              {formError}
            </p>
          )}

          <fieldset data-field="category">
            <legend className="mb-3 text-[13px] font-medium">Category</legend>
            <div role="radiogroup" aria-label="Category" className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
              {CATEGORIES.map((c) => {
                const on = category === c;
                return (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => {
                      setCategory(c);
                      setClientErrors((e) => ({ ...e, category: "" }));
                    }}
                    className={
                      "flex flex-col items-start gap-5 rounded-[14px] border p-3.5 text-left text-[13.5px] font-medium transition-all duration-200 active:scale-[0.98] " +
                      (on ? "border-ink bg-accent text-accent-ink" : "border-line bg-surface hover:border-line-strong")
                    }
                  >
                    <CategoryIcon category={c} className="size-6" />
                    <span className="leading-tight">{CATEGORY_LABEL[c]}</span>
                  </button>
                );
              })}
            </div>
            {err("category") && (
              <p className="mt-2 text-[13px] text-danger" role="alert">
                {err("category")}
              </p>
            )}
          </fieldset>

          <div data-field="title">
            <Field label="Title" error={err("title")} trailing={<span className="tabular text-[12px] text-muted">{title.length}/120</span>}>
              {({ id, describedBy, invalid }) => (
                <Input
                  id={id}
                  name="title"
                  value={title}
                  maxLength={120}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Shower runs cold after 30 seconds"
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                />
              )}
            </Field>
          </div>

          <div data-field="description">
            <Field
              label="What's going on?"
              hint="When did it start? Is anything damaged or unsafe? Best time to come by?"
              error={err("description")}
            >
              {({ id, describedBy, invalid }) => (
                <Textarea
                  id={id}
                  name="description"
                  rows={6}
                  maxLength={4000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                />
              )}
            </Field>
          </div>
        </div>

        <aside className="flex flex-col gap-8 lg:sticky lg:top-10 lg:self-start">
          <fieldset>
            <legend className="mb-3 text-[13px] font-medium">How urgent is it?</legend>
            <div role="radiogroup" aria-label="Priority" className="grid gap-2">
              {PRIORITIES.map((p) => {
                const on = priority === p;
                return (
                  <button
                    key={p}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setPriority(p)}
                    className={
                      "flex items-center justify-between rounded-[14px] border px-4 py-3 text-left transition-colors " +
                      (on
                        ? p === "URGENT"
                          ? "border-danger bg-danger-soft"
                          : "border-ink bg-surface"
                        : "border-line bg-surface/60 hover:border-line-strong")
                    }
                  >
                    <span>
                      <span className={"block text-[14px] font-medium " + (on && p === "URGENT" ? "text-danger" : "")}>{PRIORITY_LABEL[p]}</span>
                      <span className="block text-[12.5px] text-muted">{PRIORITY_HINT[p]}</span>
                    </span>
                    <span
                      aria-hidden
                      className={
                        "grid size-5 place-items-center rounded-full border-[1.5px] " +
                        (on ? (p === "URGENT" ? "border-danger" : "border-ink") : "border-line-strong")
                      }
                    >
                      {on && <span className={"size-2.5 rounded-full " + (p === "URGENT" ? "bg-danger" : "bg-ink")} />}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div data-field="roomId">
            <Field label="Room" error={err("roomId")} hint={!crew && me.rooms.length === 1 ? "Your room" : undefined}>
              {({ id, describedBy, invalid }) => (
                <Select
                  id={id}
                  name="roomId"
                  value={roomId ?? ""}
                  onChange={(e) => setRoomId(e.target.value ? Number(e.target.value) : null)}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                >
                  <option value="">Choose a room</option>
                  {roomOptions.map((r) => (
                    <option key={r.id} value={r.id}>
                      Room {r.number}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>

          <Button type="submit" size="lg" variant="primary" loading={create.isPending} icon={<PaperPlaneTiltIcon className="size-4" />}>
            Send request
          </Button>
        </aside>
      </form>
    </>
  );
}
