import { useState } from "react";
import { Navigate } from "react-router";
import { toast } from "sonner";
import { UserPlusIcon } from "@phosphor-icons/react";
import { ApiError } from "../../lib/api";
import { useUser } from "../../lib/auth";
import { useAddTeammate, usePeople } from "../../lib/queries";
import { ROLE_LABEL } from "../../lib/format";
import type { Person, Role } from "../../lib/types";
import { Button, Dialog, ErrorState, Field, Input, Segmented, Skeleton } from "../../components/ui";
import { Avatar } from "../../components/ticket-bits";
import { PageHeader, useTitle } from "./shell";

const GROUPS: { role: Role; title: string; blurb: string }[] = [
  { role: "STAFF", title: "Dorm office", blurb: "Manage rooms, codes and assignments." },
  { role: "TECHNICIAN", title: "Technicians", blurb: "Pick up and fix requests." },
  { role: "RESIDENT", title: "Residents", blurb: "Joined with a room code." },
];

export function Team() {
  useTitle("Team");
  const me = useUser();
  const people = usePeople(undefined, me.role !== "RESIDENT");
  const [adding, setAdding] = useState(false);

  if (me.role === "RESIDENT") return <Navigate to="/app" replace />;

  return (
    <>
      <PageHeader
        title="Team"
        subtitle="Everyone with an account, grouped by what they do."
        actions={
          me.role === "STAFF" && (
            <Button icon={<UserPlusIcon className="size-4" />} onClick={() => setAdding(true)}>
              Add teammate
            </Button>
          )
        }
      />
      {people.isPending ? (
        <Skeleton className="h-72" />
      ) : people.isError ? (
        <ErrorState error={people.error} onRetry={() => people.refetch()} />
      ) : (
        <div className="space-y-10">
          {GROUPS.map((g) => {
            const list = people.data.filter((p) => p.role === g.role);
            if (list.length === 0) return null;
            return (
              <section key={g.role} aria-labelledby={`group-${g.role}`}>
                <div className="mb-3 flex items-baseline justify-between gap-4">
                  <h2 id={`group-${g.role}`} className="text-[17px] font-semibold tracking-tight">
                    {g.title} <span className="tabular ml-1 text-muted">{list.length}</span>
                  </h2>
                  <p className="hidden text-[13px] text-muted sm:block">{g.blurb}</p>
                </div>
                <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {list.map((p) => (
                    <PersonCard key={p.id} person={p} you={p.id === me.id} />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
      {adding && <AddTeammate onClose={() => setAdding(false)} />}
    </>
  );
}

function PersonCard({ person, you }: { person: Person; you: boolean }) {
  return (
    <li className="flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-3.5" data-testid="person">
      <Avatar user={person} size={38} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14.5px] font-medium">
          {person.displayName}
          {you && <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-ink">You</span>}
        </p>
        <p className="truncate text-[12.5px] text-muted">{person.email}</p>
      </div>
    </li>
  );
}

function AddTeammate({ onClose }: { onClose: () => void }) {
  const add = useAddTeammate();
  const [role, setRole] = useState<Role>("TECHNICIAN");
  const [form, setForm] = useState({ displayName: "", username: "", email: "", password: "" });
  const error = add.error instanceof ApiError ? add.error : null;
  const fe = error?.fieldErrors ?? {};
  const codeField: Record<string, string> = { username_taken: "username", email_taken: "email" };
  const fieldError = (k: string) => fe[k] ?? (error && codeField[error.code] === k ? error.message : undefined);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <Dialog open onClose={onClose} title="Add a teammate" description="Share the starting password with them privately. They can change it in Settings.">
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate(
            { ...form, username: form.username.trim().toLowerCase(), email: form.email.trim(), displayName: form.displayName.trim(), role },
            {
              onSuccess: (p) => {
                toast.success(`${p.displayName} added as ${ROLE_LABEL[p.role].toLowerCase()}`);
                onClose();
              },
            },
          );
        }}
      >
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-medium">Role</span>
          <Segmented<Role>
            label="Role"
            value={role}
            onChange={setRole}
            options={[
              { value: "TECHNICIAN", label: "Technician" },
              { value: "STAFF", label: "Dorm office" },
            ]}
          />
        </div>
        <Field label="Full name" error={fieldError("displayName")}>
          {({ id, describedBy, invalid }) => <Input id={id} value={form.displayName} onChange={set("displayName")} aria-describedby={describedBy} aria-invalid={invalid} autoFocus />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Username" error={fieldError("username")}>
            {({ id, describedBy, invalid }) => <Input id={id} value={form.username} onChange={set("username")} autoCapitalize="none" aria-describedby={describedBy} aria-invalid={invalid} />}
          </Field>
          <Field label="Email" error={fieldError("email")}>
            {({ id, describedBy, invalid }) => <Input id={id} type="email" value={form.email} onChange={set("email")} aria-describedby={describedBy} aria-invalid={invalid} />}
          </Field>
        </div>
        <Field label="Starting password" hint="At least 8 characters." error={fieldError("password")}>
          {({ id, describedBy, invalid }) => <Input id={id} type="text" autoComplete="off" value={form.password} onChange={set("password")} aria-describedby={describedBy} aria-invalid={invalid} />}
        </Field>
        {error && !Object.keys(fe).length && !codeField[error.code] && (
          <p role="alert" className="text-[14px] text-danger">
            {error.message}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Discard
          </Button>
          <Button type="submit" loading={add.isPending}>
            Add teammate
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
