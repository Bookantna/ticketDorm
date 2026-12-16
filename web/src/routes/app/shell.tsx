import { useEffect, useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  DoorIcon,
  GearSixIcon,
  ListIcon,
  PlusIcon,
  SignOutIcon,
  SquaresFourIcon,
  TrayIcon,
  UsersThreeIcon,
  XIcon,
  type Icon,
} from "@phosphor-icons/react";
import { useLogout, useMe } from "../../lib/auth";
import { ROLE_LABEL } from "../../lib/format";
import type { Me } from "../../lib/types";
import { ButtonLink, Button, IconButton, Logo, Skeleton } from "../../components/ui";
import { ThemeToggle } from "../../components/theme-toggle";
import { Avatar } from "../../components/ticket-bits";

export function useTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · TicketDorm` : "TicketDorm";
  }, [title]);
}

interface NavItem {
  to: string;
  label: string;
  icon: Icon;
  end?: boolean;
  show?: (me: Me) => boolean;
}

const NAV: NavItem[] = [
  { to: "/app", label: "Overview", icon: SquaresFourIcon, end: true },
  { to: "/app/tickets", label: "Requests", icon: TrayIcon },
  { to: "/app/rooms", label: "Rooms", icon: DoorIcon },
  { to: "/app/team", label: "Team", icon: UsersThreeIcon, show: (me) => me.role !== "RESIDENT" },
  { to: "/app/settings", label: "Settings", icon: GearSixIcon },
];

function Nav({ me, onNavigate }: { me: Me; onNavigate?: () => void }) {
  return (
    <nav aria-label="App" className="flex flex-col gap-0.5">
      {NAV.filter((n) => !n.show || n.show(me)).map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          end={n.end}
          onClick={onNavigate}
          className={({ isActive }) =>
            "relative isolate flex h-10 items-center gap-3 rounded-full px-3.5 text-[14px] font-medium transition-colors " +
            (isActive ? "text-ink" : "text-muted hover:bg-surface-2/70 hover:text-ink")
          }
        >
          {({ isActive }) => (
            <>
              {isActive && (
                <motion.span
                  layoutId={onNavigate ? "nav-pill-mobile" : "nav-pill"}
                  className="absolute inset-0 -z-10 rounded-full bg-surface ring-1 ring-line"
                  transition={{ type: "spring", stiffness: 500, damping: 40 }}
                />
              )}
              <n.icon className="size-[18px]" weight={isActive ? "fill" : "regular"} aria-hidden />
              {n.label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

function UserCard({ me }: { me: Me }) {
  const logout = useLogout();
  const navigate = useNavigate();
  return (
    <div className="flex items-center gap-3 rounded-[14px] border border-line bg-surface p-2.5">
      <Avatar user={me} size={34} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] font-medium" data-testid="current-user">
          {me.displayName}
        </p>
        <p className="truncate text-[12px] text-muted">
          {ROLE_LABEL[me.role]}
          {me.role === "RESIDENT" && me.rooms.length > 0 && ` · Room ${me.rooms.map((r) => r.number).join(", ")}`}
        </p>
      </div>
      <IconButton
        label="Sign out"
        onClick={() => logout.mutate(undefined, { onSettled: () => navigate("/login", { replace: true }) })}
      >
        <SignOutIcon className="size-[18px]" />
      </IconButton>
    </div>
  );
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh" aria-busy="true" aria-label="Loading">
      <div className="hidden w-[264px] flex-col gap-3 p-5 lg:flex">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="mt-6 h-10 w-full rounded-full" />
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-full rounded-full" />
        ))}
      </div>
      <div className="flex-1 p-6 lg:p-10">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="mt-8 h-40 w-full" />
      </div>
    </div>
  );
}

export function AppShell() {
  const { data: me, isPending, isError, refetch } = useMe();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => setMenuOpen(false), [location.pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  if (isPending) return <ShellSkeleton />;
  if (isError)
    return (
      <div className="grid min-h-dvh place-items-center p-6 text-center">
        <div>
          <p className="text-lg font-semibold">We couldn't reach TicketDorm.</p>
          <p className="mt-1 text-sm text-muted">Check your connection, then try again.</p>
          <Button className="mt-5" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      </div>
    );
  if (!me) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }

  return (
    <div className="grain min-h-dvh lg:grid lg:grid-cols-[264px_1fr]">
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-bg">
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 border-r border-line px-4 py-5 lg:flex">
        <div className="flex items-center justify-between pl-2">
          <Link to="/" aria-label="TicketDorm home" className="rounded-lg">
            <Logo />
          </Link>
          <ThemeToggle />
        </div>
        <ButtonLink to="/app/tickets/new" variant="accent" icon={<PlusIcon className="size-4" weight="bold" />} className="w-full">
          New request
        </ButtonLink>
        <Nav me={me} />
        <div className="mt-auto">
          <UserCard me={me} />
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-bg/80 px-3 backdrop-blur-md lg:hidden">
        <IconButton label="Open menu" onClick={() => setMenuOpen(true)} aria-expanded={menuOpen} data-testid="mobile-menu">
          <ListIcon className="size-5" />
        </IconButton>
        <Link to="/app" aria-label="TicketDorm overview">
          <Logo />
        </Link>
        <ButtonLink to="/app/tickets/new" variant="accent" size="sm" aria-label="New request" className="!px-2.5">
          <PlusIcon className="size-4" weight="bold" />
        </ButtonLink>
      </header>

      <AnimatePresence>
        {menuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
            <motion.div
              className="absolute inset-0 bg-[rgb(10_11_9/0.45)]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMenuOpen(false)}
            />
            <motion.div
              className="absolute inset-y-0 left-0 flex w-[min(320px,86vw)] flex-col gap-6 bg-bg px-4 py-4 shadow-[var(--shadow)]"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 420, damping: 42 }}
            >
              <div className="flex items-center justify-between pl-2">
                <Logo />
                <div className="flex items-center">
                  <ThemeToggle />
                  <IconButton label="Close menu" onClick={() => setMenuOpen(false)}>
                    <XIcon className="size-5" />
                  </IconButton>
                </div>
              </div>
              <Nav me={me} onNavigate={() => setMenuOpen(false)} />
              <div className="mt-auto">
                <UserCard me={me} />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <main id="content" className="min-w-0">
        <motion.div
          key={location.pathname}
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto w-full max-w-[1120px] px-4 pb-24 pt-6 sm:px-8 lg:px-12 lg:pt-10"
        >
          <Outlet />
        </motion.div>
      </main>
    </div>
  );
}

/** Shared page header: big title, optional subtitle and actions. */
export function PageHeader({
  title,
  subtitle,
  actions,
  eyebrow,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  eyebrow?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <div className="mb-3 text-[13px] text-muted">{eyebrow}</div>}
        <h1 className="text-[clamp(1.9rem,3.6vw,2.6rem)] font-semibold leading-[1.02] tracking-[-0.045em] text-balance">{title}</h1>
        {subtitle && <p className="mt-2.5 max-w-[60ch] text-[15px] text-muted text-pretty">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
