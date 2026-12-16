import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { ApiError } from "../../lib/api";
import { useUser } from "../../lib/auth";
import { useChangePassword, useUpdateProfile } from "../../lib/queries";
import { ROLE_LABEL, fullDate } from "../../lib/format";
import { Button, Field, Input } from "../../components/ui";
import { ThemePicker } from "../../components/theme-toggle";
import { Avatar } from "../../components/ticket-bits";
import { PageHeader, useTitle } from "./shell";

function Section({ title, body, children }: { title: string; body: string; children: ReactNode }) {
  return (
    <section className="grid gap-6 border-t border-line py-10 first:border-t-0 first:pt-0 lg:grid-cols-[280px_1fr] lg:gap-14">
      <div>
        <h2 className="text-[17px] font-semibold tracking-tight">{title}</h2>
        <p className="mt-1.5 text-[14px] text-muted text-pretty">{body}</p>
      </div>
      <div className="max-w-xl">{children}</div>
    </section>
  );
}

function Profile() {
  const me = useUser();
  const update = useUpdateProfile();
  const [form, setForm] = useState({ displayName: me.displayName, email: me.email });
  const error = update.error instanceof ApiError ? update.error : null;
  const fe = error?.fieldErrors ?? {};
  const dirty = form.displayName !== me.displayName || form.email !== me.email;

  function submit(e: FormEvent) {
    e.preventDefault();
    update.mutate({ displayName: form.displayName.trim(), email: form.email.trim() }, { onSuccess: () => toast.success("Profile saved") });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <div className="flex items-center gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <Avatar user={me} size={48} />
        <div className="text-[14px]">
          <p className="font-medium">@{me.username}</p>
          <p className="text-muted">
            {ROLE_LABEL[me.role]} · member since {fullDate(me.createdAt).split(",")[0]}
          </p>
        </div>
      </div>
      <Field label="Display name" error={fe.displayName}>
        {({ id, describedBy, invalid }) => (
          <Input id={id} value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} aria-describedby={describedBy} aria-invalid={invalid} />
        )}
      </Field>
      <Field label="Email" error={fe.email ?? (error?.code === "email_taken" ? error.message : undefined)}>
        {({ id, describedBy, invalid }) => (
          <Input id={id} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} aria-describedby={describedBy} aria-invalid={invalid} />
        )}
      </Field>
      <Button type="submit" className="self-start" loading={update.isPending} disabled={!dirty}>
        Save profile
      </Button>
    </form>
  );
}

function Password() {
  const change = useChangePassword();
  const [form, setForm] = useState({ currentPassword: "", newPassword: "" });
  const error = change.error instanceof ApiError ? change.error : null;
  const fe = error?.fieldErrors ?? {};

  function submit(e: FormEvent) {
    e.preventDefault();
    change.mutate(form, {
      onSuccess: () => {
        setForm({ currentPassword: "", newPassword: "" });
        toast.success("Password changed");
      },
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <Field label="Current password" error={fe.currentPassword ?? (error?.code === "wrong_password" ? error.message : undefined)}>
        {({ id, describedBy, invalid }) => (
          <Input id={id} type="password" autoComplete="current-password" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} aria-describedby={describedBy} aria-invalid={invalid} />
        )}
      </Field>
      <Field label="New password" hint="At least 8 characters." error={fe.newPassword}>
        {({ id, describedBy, invalid }) => (
          <Input id={id} type="password" autoComplete="new-password" value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} aria-describedby={describedBy} aria-invalid={invalid} />
        )}
      </Field>
      <Button type="submit" variant="secondary" className="self-start" loading={change.isPending} disabled={!form.currentPassword || !form.newPassword}>
        Change password
      </Button>
    </form>
  );
}

export function Settings() {
  useTitle("Settings");
  return (
    <>
      <PageHeader title="Settings" />
      <Section title="Profile" body="How you show up on requests and comments.">
        <Profile />
      </Section>
      <Section title="Password" body="Use something you don't use anywhere else.">
        <Password />
      </Section>
      <Section title="Appearance" body="Follow your device, or pick a side.">
        <ThemePicker />
      </Section>
    </>
  );
}
