import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CheckIcon,
  HandGrabbingIcon,
  KeyIcon,
  ListChecksIcon,
  TimerIcon,
} from "@phosphor-icons/react";
import { useMe } from "../lib/auth";
import { useMeta } from "../lib/queries";
import { CATEGORIES, CATEGORY_LABEL } from "../lib/format";
import type { TicketStatus } from "../lib/types";
import { ButtonLink, Logo } from "../components/ui";
import { ThemeToggle } from "../components/theme-toggle";
import { Avatar, CategoryIcon, PriorityTag, StatusBadge } from "../components/ticket-bits";
import { DailyChart } from "../components/daily-chart";

const ease = [0.16, 1, 0.3, 1] as const;

function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.9, ease, delay }}
    >
      {children}
    </motion.div>
  );
}

/* ----------------------------------------------------------------- header */

function Header() {
  const { data: me } = useMe();
  return (
    <header className="sticky top-0 z-40 border-b border-transparent bg-bg/75 backdrop-blur-md supports-[backdrop-filter]:bg-bg/60">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between px-5 sm:px-8">
        <Link to="/" aria-label="TicketDorm home" className="rounded-lg">
          <Logo />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-8 text-sm text-muted md:flex">
          <a href="#how" className="transition-colors hover:text-ink">
            How it works
          </a>
          <a href="#crew" className="transition-colors hover:text-ink">
            For maintenance crews
          </a>
        </nav>
        <div className="flex items-center gap-1.5">
          <ThemeToggle />
          {me ? (
            <ButtonLink to="/app" size="sm" icon={<ArrowRightIcon className="size-3.5" />} className="flex-row-reverse">
              Open app
            </ButtonLink>
          ) : (
            <>
              <ButtonLink to="/login" variant="ghost" size="sm">
                Sign in
              </ButtonLink>
              <span className="hidden sm:block">
                <ButtonLink to="/join" size="sm">
                  Join your room
                </ButtonLink>
              </span>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------ hero */

const STAGES: { status: TicketStatus; line: string }[] = [
  { status: "OPEN", line: "Maya reported this" },
  { status: "IN_PROGRESS", line: "Kai picked this up" },
  { status: "RESOLVED", line: "Kai marked this resolved" },
];

const KAI = { id: 3, displayName: "Kai Ramos" };
const MAYA = { id: 4, displayName: "Maya Chen" };

/** The hero visual is the product itself: a real ticket card moving through its lifecycle. */
function LiveTicket() {
  const reduce = useReducedMotion();
  const [stage, setStage] = useState(reduce ? 2 : 0);

  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setStage((s) => (s + 1) % STAGES.length), 2600);
    return () => clearInterval(t);
  }, [reduce]);

  const status = STAGES[stage].status;
  const items = STAGES.slice(0, stage + 1);

  return (
    <div className="relative isolate" aria-label="Example request moving from open to resolved" role="img">
      <div
        aria-hidden
        className="absolute -inset-x-6 -inset-y-8 -z-10 rounded-[32px] bg-[radial-gradient(60%_60%_at_70%_30%,var(--accent-soft),transparent_70%)]"
      />
      <div className="rounded-[22px] border border-line bg-surface p-5 shadow-[var(--shadow)] sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 font-mono text-[12px] text-muted">
            <span className="grid size-7 place-items-center rounded-full bg-surface-2 text-ink">
              <CategoryIcon category="PLUMBING" className="size-4" />
            </span>
            #0042 · Room 204
          </span>
          <motion.span key={status} initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.5, ease }}>
            <StatusBadge status={status} />
          </motion.span>
        </div>
        <p className="mt-5 text-[22px] font-semibold leading-tight tracking-[-0.03em]">Shower runs cold after 30 seconds</p>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          Hot water lasts about half a minute, then it's ice. Started on Monday, both of us have the same thing.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <PriorityTag priority="HIGH" />
          <span className="text-[12px] text-muted">·</span>
          <span className="text-[13px] text-muted">Plumbing</span>
        </div>

        <ol className="mt-6 min-h-[121px] space-y-3 border-t border-line pt-5">
          <AnimatePresence initial={false}>
            {items.map((s, i) => (
              <motion.li
                key={s.line}
                layout
                initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.6, ease }}
                className="flex items-center gap-3 text-[13.5px]"
              >
                <Avatar user={i === 0 ? MAYA : KAI} size={24} />
                <span className="flex-1 text-ink-2">{s.line}</span>
                <span className="font-mono text-[11px] text-muted">{["9:12", "9:40", "11:05"][i]}</span>
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
      </div>

      <AnimatePresence>
        {status === "RESOLVED" && (
          <motion.div
            aria-hidden
            className="absolute -bottom-6 -left-4 hidden items-center gap-2.5 rounded-full border border-line bg-surface py-2 pl-2 pr-4 shadow-[var(--shadow)] sm:flex"
            initial={{ opacity: 0, y: 12, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.95 }}
            transition={{ duration: 0.5, ease }}
          >
            <span className="grid size-7 place-items-center rounded-full bg-accent text-accent-ink">
              <CheckIcon weight="bold" className="size-3.5" />
            </span>
            <span className="text-[13px] font-medium">Fixed in under 2 hours</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Hero() {
  const { data: me } = useMe();
  const reduce = useReducedMotion();
  const enter = <T,>(v: T) => (reduce ? false : v);
  const words = ["Broken", "stuff,", "fixed", "before", "it's", "a", "whole", "thing."];
  return (
    <section className="mx-auto grid max-w-[1240px] items-center gap-14 px-5 pb-24 pt-14 sm:px-8 lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-[1.15fr_1fr] lg:gap-20 lg:pb-16 lg:pt-6">
      <div>
        <h1 className="max-w-[12ch] text-[clamp(2.9rem,7.4vw,6.4rem)] font-semibold leading-[0.92] tracking-[-0.055em]">
          {words.map((w, i) => (
            <span key={i}>
              <motion.span
                className="inline-block"
                initial={enter({ opacity: 0, y: "0.4em" })}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.9, ease, delay: 0.05 * i }}
              >
                {w === "fixed" ? <span className="relative isolate">fixed<Underline /></span> : w}
              </motion.span>{" "}
            </span>
          ))}
        </h1>
        <motion.p
          className="mt-8 max-w-[46ch] text-[17px] leading-relaxed text-muted text-pretty sm:text-lg"
          initial={enter({ opacity: 0 })}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 0.45 }}
        >
          TicketDorm turns "the shower's cold again" into a request the maintenance crew can actually see, claim and close.
          You follow every step, and nobody has to chase anybody.
        </motion.p>
        <motion.div
          className="mt-10 flex flex-wrap items-center gap-3"
          initial={enter({ opacity: 0, y: 12 })}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease, delay: 0.55 }}
        >
          {me ? (
            <ButtonLink to="/app" size="lg" variant="accent">
              Open your dashboard
            </ButtonLink>
          ) : (
            <>
              <ButtonLink to="/join" size="lg" variant="accent">
                Join your room
              </ButtonLink>
              <ButtonLink to="/login" size="lg" variant="secondary">
                Sign in
              </ButtonLink>
            </>
          )}
        </motion.div>
      </div>
      <motion.div
        initial={enter({ opacity: 0, y: 30, rotate: 1.5 })}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={{ duration: 1.2, ease, delay: 0.25 }}
        className="mx-auto w-full max-w-[460px] lg:mr-0"
      >
        <LiveTicket />
      </motion.div>
    </section>
  );
}

function Underline() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 200 14"
      preserveAspectRatio="none"
      className="absolute -bottom-[0.06em] left-0 -z-10 h-[0.32em] w-full text-accent"
    >
      <motion.path
        d="M2 9 C 50 3, 120 3, 198 7"
        stroke="currentColor"
        strokeWidth="12"
        strokeLinecap="round"
        fill="none"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.9, ease, delay: 0.7 }}
      />
    </svg>
  );
}

/* --------------------------------------------------------------- marquee */

function CategoryMarquee() {
  const row = [...CATEGORIES, ...CATEGORIES];
  return (
    <section aria-label="Things you can report" className="border-y border-line bg-surface py-5">
      <div className="relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_10%,black_90%,transparent)]">
        <ul className="flex w-max animate-marquee gap-3 hover:[animation-play-state:paused]">
          {row.map((c, i) => (
            <li
              key={i}
              aria-hidden={i >= CATEGORIES.length}
              className="inline-flex items-center gap-2 rounded-full border border-line bg-bg px-4 py-2 text-[14px] text-ink-2"
            >
              <CategoryIcon category={c} className="size-[18px]" />
              {CATEGORY_LABEL[c]}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- how */

function How() {
  return (
    <section id="how" className="mx-auto max-w-[1240px] scroll-mt-20 px-5 py-28 sm:px-8 lg:py-36">
      <Reveal className="grid gap-6 lg:grid-cols-[1fr_1.2fr] lg:items-end">
        <div>
          <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-muted">How it works</p>
          <h2 className="mt-4 max-w-[14ch] text-[clamp(2.2rem,4.6vw,3.8rem)] font-semibold leading-[0.98] tracking-[-0.045em]">
            Three steps. One of them is waiting.
          </h2>
        </div>
        <p className="max-w-[44ch] text-[17px] leading-relaxed text-muted lg:justify-self-end">
          Your dorm office hands out a code for each room. Use it once, and every request you file lands with the right
          people, tied to the right door.
        </p>
      </Reveal>

      <div className="mt-16 grid gap-4 md:grid-cols-6">
        <Reveal className="md:col-span-2">
          <BentoCard n="01" title="Join with your room code" body="Eight characters from the dorm office. No forms to print, no RA to find.">
            <div className="mt-auto flex items-center gap-3 rounded-[14px] border border-dashed border-line-strong bg-bg px-4 py-3.5">
              <KeyIcon className="size-5 text-muted" weight="duotone" aria-hidden />
              <span className="font-mono text-[18px] tracking-[0.12em]">KX7P-M2QA</span>
            </div>
          </BentoCard>
        </Reveal>
        <Reveal className="md:col-span-4" delay={0.08}>
          <BentoCard n="02" title="Report it in thirty seconds" body="Pick what's wrong, say how bad it is, add a line or two. That's the whole form.">
            <div className="mt-auto grid grid-cols-3 gap-2 sm:grid-cols-5">
              {CATEGORIES.slice(0, 5).map((c, i) => (
                <div
                  key={c}
                  className={
                    "flex flex-col gap-3 rounded-[14px] border p-3 text-[13px] " +
                    (i === 0 ? "border-ink bg-accent text-accent-ink" : "border-line bg-bg text-ink-2")
                  }
                >
                  <CategoryIcon category={c} className="size-5" />
                  <span className="leading-tight">{CATEGORY_LABEL[c]}</span>
                </div>
              ))}
            </div>
          </BentoCard>
        </Reveal>
        <Reveal className="md:col-span-4" delay={0.04}>
          <BentoCard n="03" title="Watch it get fixed" body="Every change shows up on the request: who picked it up, what they found, when it was done.">
            <ol className="mt-auto space-y-2.5">
              {[
                { who: KAI, text: "picked this up", status: "IN_PROGRESS" as const },
                { who: KAI, text: "Replaced the mixing valve. Should hold steady now.", status: null },
                { who: KAI, text: "marked this resolved", status: "RESOLVED" as const },
              ].map((row, i) => (
                <li key={i} className="flex items-center gap-3 rounded-[12px] bg-bg px-3 py-2.5 text-[13.5px]">
                  <Avatar user={row.who} size={24} />
                  <span className="flex-1 truncate text-ink-2">
                    <span className="font-medium text-ink">Kai</span> {row.text}
                  </span>
                  {row.status && <StatusBadge status={row.status} />}
                </li>
              ))}
            </ol>
          </BentoCard>
        </Reveal>
        <Reveal className="md:col-span-2" delay={0.12}>
          <div className="flex h-full min-h-[280px] flex-col justify-between rounded-[22px] bg-ink p-7 text-bg">
            <TimerIcon className="size-7 text-accent" weight="duotone" aria-hidden />
            <div>
              <p className="text-[clamp(3rem,6vw,4.5rem)] font-semibold leading-none tracking-[-0.05em]">
                0<span className="text-accent">:</span>30
              </p>
              <p className="mt-3 max-w-[22ch] text-[15px] leading-snug text-bg/70">
                Typical time to file a request, from opening the app to hitting submit.
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function BentoCard({ n, title, body, children }: { n: string; title: string; body: string; children: ReactNode }) {
  return (
    <div className="flex h-full min-h-[280px] flex-col gap-6 rounded-[22px] border border-line bg-surface p-7">
      <div>
        <span className="font-mono text-[12px] text-muted">{n}</span>
        <h3 className="mt-3 text-[22px] font-semibold tracking-[-0.03em]">{title}</h3>
        <p className="mt-2 max-w-[40ch] text-[15px] leading-relaxed text-muted">{body}</p>
      </div>
      {children}
    </div>
  );
}

/* ---------------------------------------------------------------- crew */

function sampleDaily() {
  const created = [3, 5, 2, 4, 6, 3, 1, 2, 5, 4, 7, 3, 4, 2];
  const resolved = [2, 3, 3, 4, 4, 5, 2, 1, 4, 5, 5, 4, 3, 3];
  const today = new Date();
  return created.map((c, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (created.length - 1 - i));
    return { date: d.toISOString().slice(0, 10), created: c, resolved: resolved[i] };
  });
}

function Crew() {
  const data = sampleDaily();
  const features = [
    { icon: HandGrabbingIcon, title: "Claim in one tap", body: "Technicians pick up unassigned work themselves. No dispatcher bottleneck." },
    { icon: ListChecksIcon, title: "A queue that sorts itself", body: "Urgent first, oldest next. Filter by room, category or who's on it." },
    { icon: TimerIcon, title: "Know your numbers", body: "Resolution time, backlog and daily throughput, without a spreadsheet." },
  ];
  return (
    <section id="crew" className="mx-3 scroll-mt-16 rounded-[28px] border border-line bg-bg py-28 text-ink sm:mx-4 lg:py-36" data-theme="dark">
      <div className="mx-auto grid max-w-[1240px] gap-16 px-5 sm:px-8 lg:grid-cols-[1fr_1.1fr] lg:gap-24">
        <Reveal>
          <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-muted">For maintenance crews</p>
          <h2 className="mt-4 max-w-[13ch] text-[clamp(2.2rem,4.6vw,3.8rem)] font-semibold leading-[0.98] tracking-[-0.045em] text-ink">
            Built for the people holding the wrench.
          </h2>
          <ul className="mt-12 space-y-8">
            {features.map((f) => (
              <li key={f.title} className="flex gap-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-accent-ink">
                  <f.icon className="size-5" weight="bold" aria-hidden />
                </span>
                <div>
                  <h3 className="text-[17px] font-semibold tracking-tight text-ink">{f.title}</h3>
                  <p className="mt-1 max-w-[42ch] text-[15px] leading-relaxed text-muted">{f.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </Reveal>
        <Reveal delay={0.1} className="self-center">
          <div className="rounded-[22px] border border-line bg-surface p-6 text-ink sm:p-8">
            <div className="mb-8 grid grid-cols-3 gap-4 border-b border-line pb-7">
              {[
                ["12", "Active"],
                ["3", "Unassigned"],
                ["5.4 h", "Avg. fix time"],
              ].map(([v, l]) => (
                <div key={l}>
                  <p className="tabular text-[clamp(1.6rem,3vw,2.3rem)] font-semibold leading-none tracking-[-0.04em]">{v}</p>
                  <p className="mt-2 text-[13px] text-muted">{l}</p>
                </div>
              ))}
            </div>
            <DailyChart data={data} />
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------- manifesto */

function Manifesto() {
  return (
    <section className="mx-auto max-w-[1240px] px-5 py-28 sm:px-8 lg:py-40">
      <Reveal>
        <p className="max-w-[22ch] text-[clamp(2rem,4.4vw,3.6rem)] font-semibold leading-[1.04] tracking-[-0.04em] text-balance">
          No more sticky notes on the office door. No more <span className="text-muted">"did anyone report this?"</span> Every
          broken thing gets a name, an owner and an <span className="rounded-[0.2em] bg-accent px-[0.12em] text-accent-ink">ending</span>.
        </p>
      </Reveal>
    </section>
  );
}

/* ------------------------------------------------------------------ CTA */

function FinalCta() {
  const { data: meta } = useMeta();
  const { data: me } = useMe();
  return (
    <section className="px-3 pb-3 sm:px-4 sm:pb-4">
      <div className="relative overflow-hidden rounded-[28px] bg-accent px-6 py-20 text-accent-ink sm:px-12 lg:py-28">
        <div className="relative mx-auto flex max-w-[1180px] flex-col gap-10 lg:flex-row lg:items-end lg:justify-between">
          <h2 className="max-w-[12ch] text-[clamp(2.6rem,6.4vw,5.4rem)] font-semibold leading-[0.92] tracking-[-0.055em]">
            Your room has a code. Use it.
          </h2>
          <div className="flex flex-col items-start gap-4">
            <div className="flex flex-wrap gap-3">
              {me ? (
                <Link to="/app" className="inline-flex h-12 items-center gap-2 rounded-full bg-[#121311] px-6 text-[15px] font-medium text-[#f3f3f0] transition-transform active:scale-[0.98]">
                  Open your dashboard <ArrowUpRightIcon className="size-4" />
                </Link>
              ) : (
                <>
                  <Link to="/join" className="inline-flex h-12 items-center gap-2 rounded-full bg-[#121311] px-6 text-[15px] font-medium text-[#f3f3f0] transition-transform active:scale-[0.98]">
                    Join your room <ArrowUpRightIcon className="size-4" />
                  </Link>
                  <Link to="/login" className="inline-flex h-12 items-center rounded-full border border-[#121311]/30 px-6 text-[15px] font-medium transition-colors hover:border-[#121311]">
                    Sign in
                  </Link>
                </>
              )}
            </div>
            {meta?.demo && !me && (
              <p className="max-w-[40ch] text-[14px] leading-relaxed text-[#121311]/70">
                Just looking? This is a demo build. Sign in as a resident, technician or the dorm office with one click.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="mx-auto flex max-w-[1240px] flex-col gap-6 px-5 py-10 text-[13px] text-muted sm:flex-row sm:items-center sm:justify-between sm:px-8">
      <Logo className="text-ink" />
      <p>Maintenance requests for student housing. Made with care for everyone who's ever had a cold shower.</p>
    </footer>
  );
}

export function Landing() {
  return (
    <div className="grain">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-bg">
        Skip to content
      </a>
      <Header />
      <main id="main">
        <Hero />
        <CategoryMarquee />
        <How />
        <Crew />
        <Manifesto />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
