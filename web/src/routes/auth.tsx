import { useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRightIcon, EyeIcon, EyeSlashIcon, WrenchIcon, BuildingsIcon, UserIcon } from "@phosphor-icons/react";
import { ApiError } from "../lib/api";
import { useLogin, useMe, useRegister } from "../lib/auth";
import { useMeta } from "../lib/queries";
import { formatInviteCode, ROLE_LABEL } from "../lib/format";
import type { DemoAccount, Role } from "../lib/types";
import { Button, Field, Input, Logo } from "../components/ui";
import { ThemeToggle } from "../components/theme-toggle";
import { StatusBadge } from "../components/ticket-bits";

function safeNext(raw: string | null): string {
  return raw && raw.startsWith("/app") ? raw : "/app";
}

function AuthLayout({ children, aside }: { children: ReactNode; aside: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <div className="grain grid min-h-dvh lg:grid-cols-[1fr_minmax(0,0.9fr)]">
      <div className="flex flex-col px-5 sm:px-10">
        <header className="flex h-20 items-center justify-between">
          <Link to="/" aria-label="TicketDorm home" className="rounded-lg">
            <Logo />
          </Link>
          <ThemeToggle />
        </header>
        <main className="flex flex-1 items-center justify-center py-10">
          <motion.div
            className="w-full max-w-[400px]"
            initial={reduce ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          >
            {children}
          </motion.div>
        </main>
      </div>
      <aside className="relative m-3 hidden overflow-hidden rounded-[28px] bg-ink text-bg lg:flex lg:flex-col lg:justify-end lg:p-12">
        {aside}
      </aside>
    </div>
  );
}

function PasswordInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={show ? "text" : "password"} className="pr-12" />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Hide password" : "Show password"}
        className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
      >
        {show ? <EyeSlashIcon className="size-4" /> : <EyeIcon className="size-4" />}
      </button>
    </div>
  );
}

const ROLE_ICON: Record<Role, typeof UserIcon> = { RESIDENT: UserIcon, TECHNICIAN: WrenchIcon, STAFF: BuildingsIcon };

function DemoAccounts({ accounts, onPick, busy }: { accounts: DemoAccount[]; onPick: (a: DemoAccount) => void; busy: string | null }) {
  return (
    <div className="mt-10">
      <div className="flex items-center gap-3 text-[12px] text-muted">
        <span className="h-px flex-1 bg-line" />
        Or try a demo account
        <span className="h-px flex-1 bg-line" />
      </div>
      <ul className="mt-5 grid gap-2">
        {accounts.map((a) => {
          const I = ROLE_ICON[a.role];
          return (
            <li key={a.username}>
              <button
                type="button"
                onClick={() => onPick(a)}
                disabled={busy !== null}
                data-testid={`demo-${a.username}`}
                className="group flex w-full items-center gap-3 rounded-[14px] border border-line bg-surface px-3.5 py-3 text-left transition-[border-color,transform] hover:border-ink active:scale-[0.99] disabled:opacity-60"
              >
                <span className="grid size-9 place-items-center rounded-full bg-surface-2 text-ink transition-colors group-hover:bg-accent group-hover:text-accent-ink">
                  <I className="size-[18px]" weight="duotone" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-medium">{a.name}</span>
                  <span className="block text-[12.5px] text-muted">{a.blurb}</span>
                </span>
                <span className="text-[12px] text-muted">{busy === a.username ? "Signing in" : ROLE_LABEL[a.role]}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Quote() {
  return (
    <div className="relative">
      <div className="mb-10 flex flex-wrap gap-2">
        <StatusBadge status="OPEN" />
        <span className="text-bg/40">→</span>
        <StatusBadge status="IN_PROGRESS" />
        <span className="text-bg/40">→</span>
        <StatusBadge status="RESOLVED" className="!bg-accent !text-accent-ink" />
      </div>
      <p className="max-w-[18ch] text-[clamp(2rem,3.4vw,3rem)] font-semibold leading-[1.02] tracking-[-0.045em]">
        Report it once. Watch it get fixed.
      </p>
      <p className="mt-5 max-w-[38ch] text-[15px] leading-relaxed text-bg/60">
        Every request is visible to the crew the moment you send it, and every step after that is visible to you.
      </p>
    </div>
  );
}

export function Login() {
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const navigate = useNavigate();
  const { data: me } = useMe();
  const { data: meta } = useMeta();
  const login = useLogin();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [demoBusy, setDemoBusy] = useState<string | null>(null);

  if (me) return <Navigate to={next} replace />;

  const error = login.error instanceof ApiError ? login.error : null;

  function submit(e: FormEvent) {
    e.preventDefault();
    login.mutate({ username: username.trim(), password }, { onSuccess: () => navigate(next, { replace: true }) });
  }

  function pickDemo(a: DemoAccount) {
    setDemoBusy(a.username);
    setUsername(a.username);
    setPassword(a.password);
    login.mutate(
      { username: a.username, password: a.password },
      { onSuccess: () => navigate(next, { replace: true }), onSettled: () => setDemoBusy(null) },
    );
  }

  return (
    <AuthLayout aside={<Quote />}>
      <h1 className="text-[34px] font-semibold leading-none tracking-[-0.045em]">Welcome back</h1>
      <p className="mt-3 text-[15px] text-muted">Sign in to check on your requests.</p>

      <form onSubmit={submit} className="mt-9 flex flex-col gap-5" noValidate>
        {error && !error.fieldErrors.username && (
          <p role="alert" className="rounded-[14px] bg-danger-soft px-4 py-3 text-[14px] text-danger">
            {error.message}
          </p>
        )}
        <Field label="Username">
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              aria-describedby={describedBy}
              aria-invalid={invalid}
              required
            />
          )}
        </Field>
        <Field label="Password">
          {({ id, describedBy }) => (
            <PasswordInput
              id={id}
              name="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-describedby={describedBy}
              required
            />
          )}
        </Field>
        <Button
          type="submit"
          size="lg"
          loading={login.isPending && !demoBusy}
          disabled={!username || !password}
          className="mt-2 w-full"
        >
          Sign in
        </Button>
      </form>

      {meta?.demo && meta.demoAccounts.length > 0 && <DemoAccounts accounts={meta.demoAccounts} onPick={pickDemo} busy={demoBusy} />}

      <p className="mt-10 text-[14px] text-muted">
        New here?{" "}
        <Link to="/join" className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
          Join with your room code
        </Link>
      </p>
    </AuthLayout>
  );
}

export function Register() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { data: me } = useMe();
  const register = useRegister();
  const [form, setForm] = useState({
    inviteCode: formatInviteCode(params.get("code")),
    displayName: "",
    username: "",
    email: "",
    password: "",
  });

  if (me) return <Navigate to="/app" replace />;

  const error = register.error instanceof ApiError ? register.error : null;
  const fe = error?.fieldErrors ?? {};
  // Map server error codes onto the field that caused them.
  const codeField: Record<string, keyof typeof form> = {
    invalid_invite_code: "inviteCode",
    username_taken: "username",
    email_taken: "email",
  };
  const fieldError = (name: keyof typeof form) =>
    fe[name] ?? (error && codeField[error.code] === name ? error.message : undefined);
  const formLevel = error && !codeField[error.code] && Object.keys(fe).length === 0 ? error.message : null;

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: k === "inviteCode" ? formatInviteCode(e.target.value).slice(0, 9) : e.target.value }));

  function submit(e: FormEvent) {
    e.preventDefault();
    register.mutate(
      {
        ...form,
        inviteCode: form.inviteCode.replace(/[^A-Z0-9]/gi, ""),
        username: form.username.trim().toLowerCase(),
        email: form.email.trim(),
        displayName: form.displayName.trim(),
      },
      { onSuccess: () => navigate("/app", { replace: true }) },
    );
  }

  return (
    <AuthLayout aside={<Quote />}>
      <h1 className="text-[34px] font-semibold leading-none tracking-[-0.045em]">Join your room</h1>
      <p className="mt-3 text-[15px] text-muted text-pretty">
        Use the code from your dorm office. It links your account to your room so requests go to the right place.
      </p>

      <form onSubmit={submit} className="mt-9 flex flex-col gap-5" noValidate>
        {formLevel && (
          <p role="alert" className="rounded-[14px] bg-danger-soft px-4 py-3 text-[14px] text-danger">
            {formLevel}
          </p>
        )}
        <Field label="Room code" hint="Eight letters and numbers, like KX7P-M2QA." error={fieldError("inviteCode")}>
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              name="inviteCode"
              value={form.inviteCode}
              onChange={set("inviteCode")}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="XXXX-XXXX"
              className="font-mono text-[17px] tracking-[0.14em] placeholder:tracking-[0.14em]"
              aria-describedby={describedBy}
              aria-invalid={invalid}
              required
            />
          )}
        </Field>
        <Field label="Your name" error={fieldError("displayName")}>
          {({ id, describedBy, invalid }) => (
            <Input id={id} name="displayName" autoComplete="name" value={form.displayName} onChange={set("displayName")} aria-describedby={describedBy} aria-invalid={invalid} required />
          )}
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Username" error={fieldError("username")}>
            {({ id, describedBy, invalid }) => (
              <Input id={id} name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={form.username} onChange={set("username")} aria-describedby={describedBy} aria-invalid={invalid} required />
            )}
          </Field>
          <Field label="Email" error={fieldError("email")}>
            {({ id, describedBy, invalid }) => (
              <Input id={id} name="email" type="email" autoComplete="email" value={form.email} onChange={set("email")} aria-describedby={describedBy} aria-invalid={invalid} required />
            )}
          </Field>
        </div>
        <Field label="Password" hint="At least 8 characters." error={fieldError("password")}>
          {({ id, describedBy, invalid }) => (
            <PasswordInput id={id} name="password" autoComplete="new-password" value={form.password} onChange={set("password")} aria-describedby={describedBy} aria-invalid={invalid} required />
          )}
        </Field>
        <Button type="submit" size="lg" loading={register.isPending} className="mt-2 w-full">
          Create account <ArrowRightIcon className="size-4" />
        </Button>
      </form>

      <p className="mt-10 text-[14px] text-muted">
        Already have an account?{" "}
        <Link to="/login" className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
