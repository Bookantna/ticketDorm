import type { Category, EventType, Priority, Role, TicketStatus, TimelineItem } from "./types";

export const STATUS_LABEL: Record<TicketStatus, string> = {
  OPEN: "Open",
  IN_PROGRESS: "In progress",
  RESOLVED: "Resolved",
  CANCELLED: "Cancelled",
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  LOW: "Low",
  NORMAL: "Normal",
  HIGH: "High",
  URGENT: "Urgent",
};

export const PRIORITY_HINT: Record<Priority, string> = {
  LOW: "Whenever there's time",
  NORMAL: "This week is fine",
  HIGH: "Getting in the way",
  URGENT: "Unsafe or unusable",
};

export const CATEGORY_LABEL: Record<Category, string> = {
  PLUMBING: "Plumbing",
  ELECTRICAL: "Electrical",
  HEATING_COOLING: "Heating & cooling",
  FURNITURE: "Furniture",
  APPLIANCE: "Appliance",
  INTERNET: "Wi-Fi & network",
  CLEANING: "Cleaning",
  PEST: "Pests",
  SECURITY: "Locks & safety",
  OTHER: "Something else",
};

export const ROLE_LABEL: Record<Role, string> = {
  RESIDENT: "Resident",
  TECHNICIAN: "Technician",
  STAFF: "Dorm office",
};

export const CATEGORIES = Object.keys(CATEGORY_LABEL) as Category[];
export const PRIORITIES: Priority[] = ["LOW", "NORMAL", "HIGH", "URGENT"];
export const STATUSES: TicketStatus[] = ["OPEN", "IN_PROGRESS", "RESOLVED", "CANCELLED"];

/** Verb used on the button that moves a ticket into `target`, given where it is now. */
export function transitionLabel(from: TicketStatus, target: TicketStatus): string {
  if (target === "IN_PROGRESS") return "Start work";
  if (target === "RESOLVED") return "Mark resolved";
  if (target === "CANCELLED") return "Cancel request";
  if (from === "IN_PROGRESS") return "Back to queue";
  if (from === "CANCELLED") return "Restore";
  return "Reopen";
}

export function ticketRef(id: number): string {
  return `#${String(id).padStart(4, "0")}`;
}

export function formatInviteCode(code: string | null | undefined): string {
  if (!code) return "";
  const clean = code.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  return clean.length > 4 ? `${clean.slice(0, 4)}-${clean.slice(4)}` : clean;
}

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 31_536_000],
  ["month", 2_592_000],
  ["week", 604_800],
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
];

export function timeAgo(iso: string, now = Date.now()): string {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 45) return "just now";
  for (const [unit, size] of UNITS) {
    if (abs >= size || unit === "minute") return rtf.format(Math.round(seconds / size), unit);
  }
  return "just now";
}

const dateTime = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });
export function fullDate(iso: string): string {
  return dateTime.format(new Date(iso));
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

export function greeting(date = new Date()): string {
  const h = date.getHours();
  if (h < 5) return "Up late";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export function hoursLabel(hours: number | null): string {
  if (hours === null) return "None yet";
  if (hours < 1) return `${Math.round(hours * 60)} min`;
  if (hours < 48) return `${hours.toFixed(hours < 10 ? 1 : 0)} h`;
  return `${(hours / 24).toFixed(1)} days`;
}

/** Turns an audit event into a sentence fragment that follows the actor's name. */
export function describeEvent(item: TimelineItem): string {
  const type = item.eventType as EventType;
  switch (type) {
    case "CREATED":
      return "reported this";
    case "STATUS_CHANGED":
      if (item.to === "IN_PROGRESS") return item.from === "OPEN" ? "started work" : "moved this to in progress";
      if (item.to === "RESOLVED") return "marked this resolved";
      if (item.to === "CANCELLED") return "cancelled the request";
      if (item.to === "OPEN" && item.from === "RESOLVED") return "reopened this";
      if (item.to === "OPEN" && item.from === "CANCELLED") return "restored the request";
      return "put this back in the queue";
    case "ASSIGNED":
      return item.actor.displayName === item.to ? "picked this up" : `assigned ${item.to}`;
    case "UNASSIGNED":
      return item.actor.displayName === item.from ? "stepped off this ticket" : `took ${item.from} off this ticket`;
    case "PRIORITY_CHANGED":
      return `changed priority from ${PRIORITY_LABEL[item.from as Priority].toLowerCase()} to ${PRIORITY_LABEL[
        item.to as Priority
      ].toLowerCase()}`;
    case "EDITED":
      return "edited the details";
    default:
      return "updated this";
  }
}
