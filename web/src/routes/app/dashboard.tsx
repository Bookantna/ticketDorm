import { Link } from "react-router";
import { ArrowRightIcon, CheckCircleIcon, DoorOpenIcon, PlusIcon, TrayIcon } from "@phosphor-icons/react";
import { useUser } from "../../lib/auth";
import { useOverview, useTickets, type TicketFilters } from "../../lib/queries";
import { CATEGORY_LABEL, firstName, greeting, hoursLabel } from "../../lib/format";
import type { Me, Overview } from "../../lib/types";
import { ButtonLink, EmptyState, ErrorState, Skeleton } from "../../components/ui";
import { CategoryIcon, TicketRow } from "../../components/ticket-bits";
import { DailyChart } from "../../components/daily-chart";
import { PageHeader, useTitle } from "./shell";

interface Kpi {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "accent" | "ink" | "danger";
  to?: string;
}

function kpisFor(me: Me, o: Overview): Kpi[] {
  const fix: Kpi = { label: "Avg. fix time", value: hoursLabel(o.avgResolutionHours), hint: "Last 30 days" };
  if (me.role === "RESIDENT") {
    return [
      { label: "Active requests", value: o.active, tone: "accent", to: "/app/tickets" },
      { label: "Being worked on", value: o.inProgress, to: "/app/tickets?tab=IN_PROGRESS" },
      { label: "Fixed this week", value: o.resolvedLast7Days },
      fix,
    ];
  }
  const first: Kpi =
    me.role === "TECHNICIAN"
      ? { label: "On your plate", value: o.assignedToMe, tone: "accent", to: "/app/tickets?assignee=me" }
      : { label: "Active requests", value: o.active, tone: "accent", to: "/app/tickets" };
  return [
    first,
    { label: "Urgent", value: o.urgentActive, tone: o.urgentActive > 0 ? "danger" : undefined, to: "/app/tickets?priority=URGENT" },
    { label: "Unassigned", value: o.unassigned, to: "/app/tickets?assignee=unassigned" },
    fix,
  ];
}

function KpiTile({ kpi }: { kpi: Kpi }) {
  const body = (
    <>
      <p className={"text-[13px] font-medium " + (kpi.tone ? "" : "text-muted")}>{kpi.label}</p>
      <p className="tabular mt-6 text-[clamp(2rem,3.4vw,2.75rem)] font-semibold leading-none tracking-[-0.05em]">{kpi.value}</p>
      {kpi.hint && <p className={"mt-2 text-[12px] " + (kpi.tone ? "" : "text-muted")}>{kpi.hint}</p>}
      {kpi.to && (
        <ArrowRightIcon
          aria-hidden
          className="absolute right-4 top-4 size-4 opacity-0 transition-all duration-300 group-hover:translate-x-0.5 group-hover:opacity-70"
        />
      )}
    </>
  );
  const cls =
    "group relative flex min-h-[140px] flex-col rounded-[var(--radius-card)] p-5 transition-transform duration-300 " +
    (kpi.tone === "accent"
      ? "bg-accent text-accent-ink"
      : kpi.tone === "danger"
        ? "bg-danger-soft text-danger"
        : "border border-line bg-surface text-ink") +
    (kpi.to ? " hover:-translate-y-0.5" : "");
  return kpi.to ? (
    <Link to={kpi.to} className={cls} data-testid="kpi">
      {body}
    </Link>
  ) : (
    <div className={cls} data-testid="kpi">
      {body}
    </div>
  );
}

function Categories({ o }: { o: Overview }) {
  const total = o.activeByCategory.reduce((s, c) => s + c.count, 0);
  if (total === 0)
    return (
      <div className="flex h-full flex-col items-center justify-center py-8 text-center">
        <CheckCircleIcon className="size-8 text-muted" weight="duotone" aria-hidden />
        <p className="mt-2 text-sm text-muted">Nothing open right now.</p>
      </div>
    );
  return (
    <ul className="space-y-3.5">
      {o.activeByCategory.slice(0, 6).map((c) => (
        <li key={c.category}>
          <Link to={`/app/tickets?category=${c.category}`} className="group block">
            <div className="flex items-center justify-between text-[13.5px]">
              <span className="inline-flex items-center gap-2">
                <CategoryIcon category={c.category} className="size-4 text-muted" />
                <span className="group-hover:underline group-hover:underline-offset-4">{CATEGORY_LABEL[c.category]}</span>
              </span>
              <span className="tabular font-medium">{c.count}</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2">
              <div className="h-full rounded-full bg-ink transition-[width] duration-700" style={{ width: `${(c.count / total) * 100}%` }} />
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function TicketList({ title, filters, empty, to }: { title: string; filters: TicketFilters; empty: string; to: string }) {
  const q = useTickets({ ...filters, size: 6 });
  return (
    <section className="rounded-[var(--radius-card)] border border-line bg-surface/60 p-2 sm:p-3">
      <div className="flex items-center justify-between px-2 pb-1 pt-2 sm:px-3">
        <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
        <Link to={to} className="inline-flex items-center gap-1 text-[13px] text-muted hover:text-ink">
          See all <ArrowRightIcon className="size-3.5" aria-hidden />
        </Link>
      </div>
      {q.isPending ? (
        <div className="space-y-2 p-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : q.isError ? (
        <div className="p-3">
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        </div>
      ) : q.data.content.length === 0 ? (
        <p className="px-3 py-8 text-center text-sm text-muted">{empty}</p>
      ) : (
        <ul>
          {q.data.content.map((t) => (
            <TicketRow key={t.id} ticket={t} />
          ))}
        </ul>
      )}
    </section>
  );
}

function Lists({ me }: { me: Me }) {
  if (me.role === "RESIDENT")
    return (
      <TicketList
        title="Latest in your room"
        filters={{ sort: "updated" }}
        empty="No requests yet. When something breaks, it'll show up here."
        to="/app/tickets"
      />
    );
  if (me.role === "TECHNICIAN")
    return (
      <div className="grid gap-4 xl:grid-cols-2">
        <TicketList
          title="Your queue"
          filters={{ assignee: "me", status: ["OPEN", "IN_PROGRESS"], sort: "priority" }}
          empty="Nothing assigned to you. Grab something from the right."
          to="/app/tickets?assignee=me"
        />
        <TicketList
          title="Up for grabs"
          filters={{ assignee: "unassigned", status: ["OPEN"], sort: "priority" }}
          empty="Every open request has an owner. Nice."
          to="/app/tickets?assignee=unassigned"
        />
      </div>
    );
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <TicketList
        title="Needs an owner"
        filters={{ assignee: "unassigned", status: ["OPEN", "IN_PROGRESS"], sort: "priority" }}
        empty="Every active request has someone on it."
        to="/app/tickets?assignee=unassigned"
      />
      <TicketList title="Recently updated" filters={{ sort: "updated" }} empty="No activity yet." to="/app/tickets" />
    </div>
  );
}

export function Dashboard() {
  const me = useUser();
  useTitle("Overview");
  const overview = useOverview();
  const homeless = me.role === "RESIDENT" && me.rooms.length === 0;

  const subtitle =
    me.role === "RESIDENT"
      ? me.rooms.length
        ? `Here's what's happening in Room ${me.rooms.map((r) => r.number).join(" and ")}.`
        : "Join your room to start reporting."
      : me.role === "TECHNICIAN"
        ? "Here's the queue. Urgent work floats to the top."
        : "Here's the state of the building today.";

  return (
    <>
      <PageHeader
        title={
          <>
            {greeting()}, {firstName(me.displayName)}.
          </>
        }
        subtitle={subtitle}
        actions={
          !homeless && (
            <span className="hidden lg:block">
              <ButtonLink to="/app/tickets/new" variant="primary" icon={<PlusIcon className="size-4" weight="bold" />}>
                New request
              </ButtonLink>
            </span>
          )
        }
      />

      {homeless ? (
        <EmptyState
          icon={<DoorOpenIcon className="size-6" weight="bold" />}
          title="You're not in a room yet"
          body="Ask your dorm office for your room code. Once you join, you can report problems and see what your roommates have reported."
          action={<ButtonLink to="/app/rooms">Enter a room code</ButtonLink>}
        />
      ) : overview.isError ? (
        <ErrorState error={overview.error} onRetry={() => overview.refetch()} />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {overview.isPending
              ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[140px] rounded-[var(--radius-card)]" />)
              : kpisFor(me, overview.data).map((k) => <KpiTile key={k.label} kpi={k} />)}
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
            <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-6">
              <h2 className="mb-5 text-[15px] font-semibold tracking-tight">Last 14 days</h2>
              {overview.isPending ? <Skeleton className="h-[220px] w-full" /> : <DailyChart data={overview.data.daily} />}
            </section>
            <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-6">
              <h2 className="mb-5 flex items-center justify-between text-[15px] font-semibold tracking-tight">
                Open by category
                <TrayIcon className="size-4 text-muted" aria-hidden />
              </h2>
              {overview.isPending ? <Skeleton className="h-[200px] w-full" /> : <Categories o={overview.data} />}
            </section>
          </div>

          <Lists me={me} />
        </div>
      )}
    </>
  );
}
