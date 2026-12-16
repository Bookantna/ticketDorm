export type Role = "RESIDENT" | "TECHNICIAN" | "STAFF";
export type TicketStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CANCELLED";
export type Priority = "LOW" | "NORMAL" | "HIGH" | "URGENT";
export type Category =
  | "PLUMBING"
  | "ELECTRICAL"
  | "HEATING_COOLING"
  | "FURNITURE"
  | "APPLIANCE"
  | "INTERNET"
  | "CLEANING"
  | "PEST"
  | "SECURITY"
  | "OTHER";
export type EventType = "CREATED" | "STATUS_CHANGED" | "ASSIGNED" | "UNASSIGNED" | "PRIORITY_CHANGED" | "EDITED";

export interface RoomRef {
  id: number;
  number: string;
}

export interface UserSummary {
  id: number;
  username: string;
  displayName: string;
  role: Role;
}

export interface Me {
  id: number;
  username: string;
  displayName: string;
  email: string;
  role: Role;
  rooms: RoomRef[];
  createdAt: string;
}

export interface Session {
  user: Me;
  token: string;
  expiresAt: string;
}

export interface TicketSummary {
  id: number;
  title: string;
  category: Category;
  priority: Priority;
  status: TicketStatus;
  room: RoomRef;
  reporter: UserSummary;
  assignee: UserSummary | null;
  commentCount: number;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
}

export interface TimelineItem {
  id: string;
  kind: "COMMENT" | "EVENT";
  actor: UserSummary;
  createdAt: string;
  body: string | null;
  eventType: EventType | null;
  from: string | null;
  to: string | null;
}

export interface Permissions {
  canEdit: boolean;
  canComment: boolean;
  canAssign: boolean;
  canClaim: boolean;
  canDelete: boolean;
  transitions: TicketStatus[];
}

export interface TicketDetail {
  ticket: TicketSummary;
  description: string;
  timeline: TimelineItem[];
  permissions: Permissions;
}

export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface RoomView {
  id: number;
  number: string;
  floor: string | null;
  description: string | null;
  inviteCode: string | null;
  memberCount: number;
  openTickets: number;
  members: UserSummary[] | null;
}

export interface Person {
  id: number;
  username: string;
  displayName: string;
  email: string;
  role: Role;
}

export interface Overview {
  open: number;
  inProgress: number;
  resolved: number;
  cancelled: number;
  active: number;
  urgentActive: number;
  unassigned: number;
  assignedToMe: number;
  resolvedLast7Days: number;
  avgResolutionHours: number | null;
  daily: { date: string; created: number; resolved: number }[];
  activeByCategory: { category: Category; count: number }[];
}

export interface DemoAccount {
  username: string;
  password: string;
  role: Role;
  name: string;
  blurb: string;
}

export interface Meta {
  name: string;
  demo: boolean;
  demoAccounts: DemoAccount[];
}
