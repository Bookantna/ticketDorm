import { clsx } from "clsx";
import { useId, useState } from "react";

export interface DailyPoint {
  date: string;
  created: number;
  resolved: number;
}

const dayFmt = new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" });
const shortFmt = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });

/**
 * Paired bar chart: reported (outlined) vs resolved (filled accent), per day.
 * Pure SVG + HTML so it themes with CSS variables and needs no chart library.
 */
export function DailyChart({ data, className, compact }: { data: DailyPoint[]; className?: string; compact?: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const titleId = useId();
  const max = Math.max(2, ...data.map((d) => Math.max(d.created, d.resolved)));
  const height = compact ? 120 : 168;
  const active = hover ?? data.length - 1;
  const point = data[active];
  const totalCreated = data.reduce((s, d) => s + d.created, 0);
  const totalResolved = data.reduce((s, d) => s + d.resolved, 0);

  return (
    <figure className={clsx("flex flex-col", className)} aria-labelledby={titleId}>
      <figcaption id={titleId} className="sr-only">
        Requests reported and resolved per day over the last {data.length} days: {totalCreated} reported,{" "}
        {totalResolved} resolved.
      </figcaption>
      <div className="mb-4 flex items-end justify-between gap-4">
        <div aria-live="polite">
          <p className="text-[12px] text-muted">{point ? dayFmt.format(new Date(point.date + "T12:00:00")) : ""}</p>
          <p className="mt-0.5 flex items-baseline gap-3 text-sm">
            <span className="tabular font-medium">{point?.created ?? 0} reported</span>
            <span className="tabular text-muted">{point?.resolved ?? 0} resolved</span>
          </p>
        </div>
        <div className="flex items-center gap-3 text-[12px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px] border border-ink" aria-hidden /> Reported
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px] bg-accent ring-1 ring-ink/20" aria-hidden /> Resolved
          </span>
        </div>
      </div>
      <div
        className="relative grid items-end gap-[3px] sm:gap-1.5"
        style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))`, height }}
        onMouseLeave={() => setHover(null)}
        aria-hidden
      >
        {[0.5, 1].map((f) => (
          <div
            key={f}
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-line"
            style={{ bottom: `${f * 100}%` }}
          />
        ))}
        {data.map((d, i) => (
          <div
            key={d.date}
            className="relative flex h-full cursor-default items-end justify-center gap-[2px]"
            onMouseEnter={() => setHover(i)}
          >
            <div
              className={clsx(
                "w-1/2 max-w-3.5 rounded-t-[4px] border border-b-0 border-ink/70 transition-[height,opacity] duration-500 ease-[var(--ease-out-expo)]",
                i === active ? "bg-ink/10" : "bg-transparent",
                d.created === 0 && "invisible",
              )}
              style={{ height: `${Math.max(d.created ? 4 : 0, (d.created / max) * 100)}%` }}
            />
            <div
              className={clsx(
                "w-1/2 max-w-3.5 rounded-t-[4px] bg-accent transition-[height,opacity] duration-500 ease-[var(--ease-out-expo)]",
                hover !== null && i !== active && "opacity-50",
              )}
              style={{ height: `${Math.max(d.resolved ? 4 : 0, (d.resolved / max) * 100)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between font-mono text-[11px] text-muted" aria-hidden>
        <span>{data[0] && shortFmt.format(new Date(data[0].date + "T12:00:00"))}</span>
        <span>Today</span>
      </div>
    </figure>
  );
}
