import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, query } from "./api";
import { ME_KEY } from "./auth";
import type {
  Category,
  Me,
  Meta,
  Overview,
  Page,
  Person,
  Priority,
  Role,
  RoomView,
  TicketDetail,
  TicketStatus,
  TicketSummary,
} from "./types";

export interface TicketFilters {
  status?: TicketStatus[];
  priority?: Priority[];
  category?: Category[];
  roomId?: number;
  assignee?: string;
  mine?: boolean;
  q?: string;
  sort?: string;
  size?: number;
}

export const keys = {
  tickets: ["tickets"] as const,
  ticketList: (f: TicketFilters) => ["tickets", "list", f] as const,
  ticket: (id: number) => ["tickets", "detail", id] as const,
  rooms: ["rooms"] as const,
  room: (id: number) => ["rooms", id] as const,
  stats: ["stats"] as const,
  people: (role?: Role) => ["people", role ?? "all"] as const,
  meta: ["meta"] as const,
};

export function useMeta() {
  return useQuery({ queryKey: keys.meta, queryFn: () => api<Meta>("/api/meta"), staleTime: Infinity });
}

export function useTickets(f: TicketFilters, page = 0) {
  return useQuery({
    queryKey: [...keys.ticketList(f), page],
    queryFn: ({ signal }) =>
      api<Page<TicketSummary>>(
        "/api/tickets" +
          query({
            status: f.status,
            priority: f.priority,
            category: f.category,
            roomId: f.roomId,
            assignee: f.assignee,
            mine: f.mine,
            q: f.q,
            sort: f.sort,
            page,
            size: f.size ?? 20,
          }),
        { signal },
      ),
    placeholderData: keepPreviousData,
  });
}

export function useTicket(id: number) {
  return useQuery({ queryKey: keys.ticket(id), queryFn: () => api<TicketDetail>(`/api/tickets/${id}`) });
}

export function useOverview() {
  return useQuery({ queryKey: keys.stats, queryFn: () => api<Overview>("/api/stats/overview") });
}

export function useRooms() {
  return useQuery({ queryKey: keys.rooms, queryFn: () => api<RoomView[]>("/api/rooms") });
}

export function useRoom(id: number | null) {
  return useQuery({
    queryKey: keys.room(id ?? 0),
    queryFn: () => api<RoomView>(`/api/rooms/${id}`),
    enabled: id !== null,
    staleTime: 0,
  });
}

export function usePeople(role?: Role, enabled = true) {
  return useQuery({
    queryKey: keys.people(role),
    queryFn: () => api<Person[]>("/api/users" + query({ role })),
    enabled,
  });
}

/** Writes to a ticket return the fresh detail; seed the cache with it and refresh lists. */
function useTicketWrite<V>(id: number, fn: (v: V) => Promise<TicketDetail>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (detail) => {
      qc.setQueryData(keys.ticket(id), detail);
      qc.invalidateQueries({ queryKey: ["tickets", "list"] });
      qc.invalidateQueries({ queryKey: keys.stats });
      qc.invalidateQueries({ queryKey: keys.rooms });
    },
  });
}

export function useChangeStatus(id: number) {
  return useTicketWrite(id, (v: { status: TicketStatus; note?: string }) =>
    api<TicketDetail>(`/api/tickets/${id}/status`, { method: "POST", body: v }),
  );
}

export function useAssign(id: number) {
  return useTicketWrite(id, (assigneeId: number | null) =>
    api<TicketDetail>(`/api/tickets/${id}/assignee`, { method: "POST", body: { assigneeId } }),
  );
}

export function useComment(id: number) {
  return useTicketWrite(id, (body: string) =>
    api<TicketDetail>(`/api/tickets/${id}/comments`, { method: "POST", body: { body } }),
  );
}

export function useUpdateTicket(id: number) {
  return useTicketWrite(
    id,
    (v: { title?: string; description?: string; category?: Category; priority?: Priority }) =>
      api<TicketDetail>(`/api/tickets/${id}`, { method: "PATCH", body: v }),
  );
}

export function useDeleteTicket() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api<void>(`/api/tickets/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.tickets });
      qc.invalidateQueries({ queryKey: keys.stats });
    },
  });
}

export interface NewTicket {
  title: string;
  description: string;
  category: Category;
  priority: Priority;
  roomId: number;
}

export function useCreateTicket() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: NewTicket) => api<TicketDetail>("/api/tickets", { method: "POST", body }),
    onSuccess: (detail) => {
      qc.setQueryData(keys.ticket(detail.ticket.id), detail);
      qc.invalidateQueries({ queryKey: ["tickets", "list"] });
      qc.invalidateQueries({ queryKey: keys.stats });
      qc.invalidateQueries({ queryKey: keys.rooms });
    },
  });
}

function useRoomWrite<V>(fn: (v: V) => Promise<RoomView>, refreshMe = false) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.rooms });
      if (refreshMe) qc.invalidateQueries({ queryKey: ME_KEY });
    },
  });
}

export function useJoinRoom() {
  return useRoomWrite(
    (inviteCode: string) => api<RoomView>("/api/rooms/join", { method: "POST", body: { inviteCode } }),
    true,
  );
}

export function useCreateRoom() {
  return useRoomWrite((v: { number: string; floor?: string; description?: string }) =>
    api<RoomView>("/api/rooms", { method: "POST", body: v }),
  );
}

export function useRotateInvite() {
  return useRoomWrite((id: number) => api<RoomView>(`/api/rooms/${id}/invite-code`, { method: "POST" }));
}

export function useLeaveRoom() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api<void>(`/api/rooms/${id}/membership`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.rooms });
      qc.invalidateQueries({ queryKey: ME_KEY });
    },
  });
}

export function useAddTeammate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { username: string; email: string; displayName: string; password: string; role: Role }) =>
      api<Person>("/api/users", { method: "POST", body: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["people"] }),
  });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { displayName: string; email: string }) => api<Me>("/api/auth/me", { method: "PATCH", body: v }),
    onSuccess: (me) => qc.setQueryData(ME_KEY, me),
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (v: { currentPassword: string; newPassword: string }) =>
      api<void>("/api/auth/password", { method: "POST", body: v }),
  });
}
