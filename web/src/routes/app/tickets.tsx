import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import {
  FunnelSimpleIcon,
  KanbanIcon,
  ListBulletsIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  TrayIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useUser } from "../../lib/auth";
import { usePeople, useRooms, useTickets, type TicketFilters } from "../../lib/queries";
import { CATEGORIES, CATEGORY_LABEL, PRIORITIES, PRIORITY_LABEL, STATUS_LABEL } from "../../lib/format";
import type { Category, Priority, TicketStatus, TicketSummary } from "../../lib/types";
import { Button, ButtonLink, EmptyState, ErrorState, Kbd, Segmented, Select, Skeleton } from "../../components/ui";
import { StatusBadge, TicketCard, TicketRow } from "../../components/ticket-bits";
import { PageHeader, useTitle } from "./shell";

const TABS: { key: string; label: string; status: TicketStatus[] }[] = [
  { key: "all", label: "All", status: [] },
  { key: "active", label: "Active", status: ["OPEN", "IN_PROGRESS"] },
  { key: "OPEN", label: "Open", status: ["OPEN"] },
  { key: "IN_PROGRESS", label: "In progress", status: ["IN_PROGRESS"] },
  { key: "RESOLVED", label: "Resolved", status: ["RESOLVED"] },
  { key: "CANCELLED", label: "Cancelled", status: ["CANCELLED"] },
];

const SORTS = [
  { value: "updated", label: "Recently updated" },
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "priority", label: "Most urgent" },
];

const PAGE = 20;

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function Tickets() {
  useTitle("Requests");
  const me = useUser();
  const crew = me.role !== "RESIDENT";
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState<"list" | "board">(() => (localStorage.getItem("td-view") === "board" ? "board" : "list"));
  const [limit, setLimit] = useState(PAGE);
  const [showFilters, setShowFilters] = useState(false);

  const tab = params.get("tab") ?? (params.getAll("status").length ? "custom" : "all");
  const statusFromUrl = params.getAll("status") as TicketStatus[];
  const status = tab === "custom" ? statusFromUrl : (TABS.find((t) => t.key === tab)?.status ?? []);

  const [search, setSearch] = useState(params.get("q") ?? "");
  const q = useDebounced(search.trim(), 250);

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
    setLimit(PAGE);
  };

  useEffect(() => {
    if ((params.get("q") ?? "") !== q) update({ q: q || null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const filters: TicketFilters = useMemo(
    () => ({
      status: status.length ? status : undefined,
      priority: params.get("priority") ? [params.get("priority") as Priority] : undefined,
      category: params.get("category") ? [params.get("category") as Category] : undefined,
      assignee: params.get("assignee") ?? undefined,
      roomId: params.get("room") ? Number(params.get("room")) : undefined,
      mine: params.get("mine") === "true" || undefined,
      q: q || undefined,
      sort: params.get("sort") ?? "updated",
      size: view === "board" ? 100 : limit,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [params, q, limit, view, tab],
  );

  const tickets = useTickets(filters);
  const rooms = useRooms();
  const techs = usePeople("TECHNICIAN", crew);

  const activeFilterCount = ["priority", "category", "assignee", "room", "mine"].filter((k) => params.get(k)).length;

  const setViewPersist = (v: "list" | "board") => {
    setView(v);
    try {
      localStorage.setItem("td-view", v);
    } catch {
      /* ignore */
    }
  };

  // "/" focuses search, like most tools people already know.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) {
        e.preventDefault();
        document.getElementById("ticket-search")?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const total = tickets.data?.totalElements ?? 0;

  return (
    <>
      <PageHeader
        title="Requests"
        subtitle={crew ? "Every request across the building." : "Everything reported in your room, newest activity first."}
        actions={
          <ButtonLink to="/app/tickets/new" variant="primary" icon={<PlusIcon className="size-4" weight="bold" />}>
            New request
          </ButtonLink>
        }
      />

      {/* Search + view controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Search requests</span>
          <MagnifyingGlassIcon className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-muted" aria-hidden />
          <input
            id="ticket-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, description or #id"
            className="h-11 w-full rounded-full border border-line-strong bg-surface pl-11 pr-12 text-[15px] outline-none transition-[border-color,box-shadow] placeholder:text-muted/80 focus:border-ink focus:shadow-[0_0_0_4px_var(--accent-soft)]"
          />
          <span className="pointer-events-none absolute right-4 top-1/2 hidden -translate-y-1/2 sm:block">
            <Kbd>/</Kbd>
          </span>
        </label>
        <div className="flex items-center gap-2">
          <Button
            variant={showFilters || activeFilterCount ? "secondary" : "ghost"}
            onClick={() => setShowFilters((s) => !s)}
            aria-expanded={showFilters}
            aria-controls="ticket-filters"
            icon={<FunnelSimpleIcon className="size-4" />}
          >
            Filters
            {activeFilterCount > 0 && (
              <span className="grid size-5 place-items-center rounded-full bg-accent text-[11px] font-semibold text-accent-ink">{activeFilterCount}</span>
            )}
          </Button>
          <Segmented
            label="View"
            value={view}
            onChange={setViewPersist}
            options={[
              { value: "list", label: <ListBulletsIcon className="size-4" aria-label="List view" />, title: "List view" },
              { value: "board", label: <KanbanIcon className="size-4" aria-label="Board view" />, title: "Board view" },
            ]}
          />
        </div>
      </div>

      {showFilters && (
        <div id="ticket-filters" className="mt-3 grid gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-5">
          <FilterSelect label="Priority" value={params.get("priority") ?? ""} onChange={(v) => update({ priority: v })}>
            <option value="">Any priority</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABEL[p]}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect label="Category" value={params.get("category") ?? ""} onChange={(v) => update({ category: v })}>
            <option value="">Any category</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </option>
            ))}
          </FilterSelect>
          {crew ? (
            <FilterSelect label="Assignee" value={params.get("assignee") ?? ""} onChange={(v) => update({ assignee: v })}>
              <option value="">Anyone</option>
              {me.role === "TECHNICIAN" && <option value="me">Me</option>}
              <option value="unassigned">Unassigned</option>
              {techs.data
                ?.filter((t) => t.id !== me.id)
                .map((t) => (
                  <option key={t.id} value={String(t.id)}>
                    {t.displayName}
                  </option>
                ))}
            </FilterSelect>
          ) : (
            <FilterSelect label="Reported by" value={params.get("mine") ?? ""} onChange={(v) => update({ mine: v })}>
              <option value="">Anyone in my room</option>
              <option value="true">Only me</option>
            </FilterSelect>
          )}
          <FilterSelect label="Room" value={params.get("room") ?? ""} onChange={(v) => update({ room: v })}>
            <option value="">All rooms</option>
            {rooms.data?.map((r) => (
              <option key={r.id} value={String(r.id)}>
                Room {r.number}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect label="Sort" value={params.get("sort") ?? "updated"} onChange={(v) => update({ sort: v === "updated" ? null : v })}>
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </FilterSelect>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={() => update({ priority: null, category: null, assignee: null, room: null, mine: null })}
              className="inline-flex items-center gap-1.5 justify-self-start text-[13px] font-medium text-muted hover:text-ink sm:col-span-2 lg:col-span-5"
            >
              <XIcon className="size-3.5" aria-hidden /> Clear filters
            </button>
          )}
        </div>
      )}

      {/* Status tabs */}
      {view === "list" && (
        <div role="tablist" aria-label="Status" className="-mx-4 mt-6 flex gap-1 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          {TABS.map((t) => {
            const active = t.key === tab;
            return (
              <button
                key={t.key}
                role="tab"
                aria-selected={active}
                onClick={() => {
                  const next = new URLSearchParams(params);
                  next.delete("status");
                  if (t.key === "all") next.delete("tab");
                  else next.set("tab", t.key);
                  setParams(next, { replace: true });
                  setLimit(PAGE);
                }}
                className={
                  "h-8 shrink-0 rounded-full px-3.5 text-[13px] font-medium transition-colors " +
                  (active ? "bg-ink text-bg" : "text-muted hover:bg-surface-2 hover:text-ink")
                }
              >
                {t.label}
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-4" aria-live="polite" aria-busy={tickets.isFetching}>
        {tickets.isPending ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-[68px] w-full" />
            ))}
          </div>
        ) : tickets.isError ? (
          <ErrorState error={tickets.error} onRetry={() => tickets.refetch()} />
        ) : tickets.data.content.length === 0 ? (
          <EmptyState
            icon={<TrayIcon className="size-6" weight="bold" />}
            title={q || activeFilterCount || tab !== "all" ? "Nothing matches" : "No requests yet"}
            body={
              q || activeFilterCount || tab !== "all"
                ? "Try a different search or loosen the filters."
                : "When something needs fixing, report it here and the crew will pick it up."
            }
            action={
              !(q || activeFilterCount || tab !== "all") && (
                <ButtonLink to="/app/tickets/new" icon={<PlusIcon className="size-4" weight="bold" />}>
                  Report a problem
                </ButtonLink>
              )
            }
          />
        ) : view === "board" ? (
          <Board tickets={tickets.data.content} />
        ) : (
          <>
            <p className="mb-1 px-3 text-[13px] text-muted sm:px-4" data-testid="ticket-count">
              {total} {total === 1 ? "request" : "requests"}
            </p>
            <ul className={"-mx-3 sm:mx-0 " + (tickets.isPlaceholderData ? "opacity-60 transition-opacity" : "")} data-testid="ticket-list">
              {tickets.data.content.map((t) => (
                <TicketRow key={t.id} ticket={t} />
              ))}
            </ul>
            {total > tickets.data.content.length && limit < 100 && (
              <div className="mt-6 flex justify-center">
                <Button variant="secondary" loading={tickets.isFetching} onClick={() => setLimit((l) => Math.min(100, l + PAGE))}>
                  Show more
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (v: string | null) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[12px] font-medium text-muted">{label}</span>
      <Select value={value} onChange={(e) => onChange(e.target.value || null)} className="h-10 text-[14px]">
        {children}
      </Select>
    </label>
  );
}

function Board({ tickets }: { tickets: TicketSummary[] }) {
  const cols: TicketStatus[] = ["OPEN", "IN_PROGRESS", "RESOLVED"];
  return (
    <div className="-mx-4 grid auto-cols-[minmax(280px,1fr)] grid-flow-col gap-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0 lg:grid-flow-row lg:grid-cols-3">
      {cols.map((s) => {
        const items = tickets.filter((t) => t.status === s);
        return (
          <section key={s} aria-label={STATUS_LABEL[s]} className="rounded-[18px] bg-surface-2/50 p-2.5" data-testid={`column-${s}`}>
            <header className="flex items-center justify-between px-1.5 pb-3 pt-1">
              <StatusBadge status={s} />
              <span className="tabular text-[13px] text-muted">{items.length}</span>
            </header>
            <div className="flex flex-col gap-2">
              {items.length === 0 ? (
                <p className="rounded-[14px] border border-dashed border-line-strong px-3 py-6 text-center text-[13px] text-muted">Nothing here</p>
              ) : (
                items.map((t) => <TicketCard key={t.id} ticket={t} />)
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
