import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, api } from "./api";
import type { Me, Session } from "./types";

export const ME_KEY = ["me"] as const;

async function fetchMe(): Promise<Me | null> {
  try {
    return await api<Me>("/api/auth/me");
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  }
}

export function useMe() {
  return useQuery({ queryKey: ME_KEY, queryFn: fetchMe, staleTime: 60_000, retry: 1 });
}

/** Same as useMe but for screens behind RequireAuth, where the user is guaranteed. */
export function useUser(): Me {
  const { data } = useMe();
  if (!data) throw new Error("useUser used outside an authenticated route");
  return data;
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { username: string; password: string }) =>
      api<Session>("/api/auth/login", { method: "POST", body }),
    onSuccess: (session) => {
      qc.clear();
      qc.setQueryData(ME_KEY, session.user);
    },
  });
}

export interface RegisterInput {
  username: string;
  email: string;
  displayName: string;
  password: string;
  inviteCode: string;
}

export function useRegister() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: RegisterInput) => api<Session>("/api/auth/register", { method: "POST", body }),
    onSuccess: (session) => {
      qc.clear();
      qc.setQueryData(ME_KEY, session.user);
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>("/api/auth/logout", { method: "POST" }),
    onSettled: () => {
      qc.clear();
      qc.setQueryData(ME_KEY, null);
    },
  });
}
