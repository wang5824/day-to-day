import { createClient } from "@supabase/supabase-js";
import { assertPlanner, emptyPlanner, type Planner } from "./domain";
import { loadPlannerState, type Stored } from "./cloudPlanner";
export type { Stored } from "./cloudPlanner";
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
const validUrl = (() => {
  try {
    return ["https:", "http:"].includes(new URL(url || "").protocol);
  } catch {
    return false;
  }
})();
export const configError =
  !!url !== !!key
    ? "Supabase URL과 publishable key를 모두 설정해 주세요."
    : url && !validUrl
      ? "Supabase URL 형식을 확인해 주세요. https://로 시작하는 프로젝트 URL이 필요해요."
      : key?.startsWith("sb_secret_")
        ? "서버용 secret key는 사용할 수 없어요. publishable key를 입력해 주세요."
        : null;
export const supabase =
  url && key && !configError ? createClient(url, key) : null;
export async function getLoginProviders(signal?: AbortSignal) {
  if (!supabase || !url || !key) throw Error("로그인 연결 설정을 확인해 주세요.");
  const response = await fetch(`${url.replace(/\/$/, "")}/auth/v1/settings`, {
    headers: { apikey: key },
    signal: signal ?? AbortSignal.timeout(10000),
    cache: "no-store",
  });
  if (!response.ok) throw Error("로그인 정보를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.");
  const settings = await response.json();
  if (!settings.external || typeof settings.external !== "object")
    throw Error("로그인 정보를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.");
  return { google: settings.external.google === true, email: settings.external.email === true };
}
export type Profile = {
  id: string;
  display_name: string;
  friend_code: string;
  share_tasks: boolean;
};
export type FriendSummary = {
  id: string;
  display_name: string;
  total: number;
  done: number;
  completed_minutes: number;
  tasks:
    | null
    | {
        id: string;
        title: string;
        start: string;
        end: string;
        done: boolean;
      }[];
  cheered: boolean;
  cheers_received: number;
};
export type FriendRequest = {
  id: string;
  requester: string;
  recipient: string;
  display_name: string;
  incoming: boolean;
};
const STORE = "day-to-day-planner-v1";
export function readLocal(): Stored {
  const s = localStorage.getItem(STORE);
  if (!s) return { data: emptyPlanner(), revision: 0 };
  const parsed = JSON.parse(s);
  assertPlanner(parsed.data);
  return parsed;
}
export function saveLocal(data: Planner, revision: number): Stored {
  const now = readLocal();
  if (now.revision !== revision)
    throw Error(
      "다른 탭에서 기록이 변경됐어요. 최신 기록을 불러온 뒤 다시 시도해 주세요.",
    );
  const next = { data, revision: revision + 1 };
  localStorage.setItem(STORE, JSON.stringify(next));
  return next;
}
export async function loadCloud(previous?: Stored): Promise<Stored> {
  return loadPlannerState(supabase!, previous);
}
export async function saveCloud(
  data: Planner,
  revision: number,
): Promise<Stored> {
  const r = await supabase!.rpc("save_planner_state", {
    p_data: data,
    p_revision: revision,
  });
  if (r.error) throw r.error;
  return { data, revision: Number(r.data) };
}
export async function getProfile(): Promise<Profile> {
  const { data, error } = await supabase!
    .from("profiles")
    .select("id,display_name,friend_code,share_tasks")
    .single();
  if (error) throw error;
  return data;
}
export async function rpc<T>(
  name: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  if (!supabase)
    throw Error("친구 기능은 Supabase 연결 후 로그인하면 사용할 수 있어요.");
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data as T;
}
export function message(e: unknown): string {
  const msg =
    e instanceof Error
      ? e.message
      : (e as { message?: string })?.message ||
        "저장하지 못했어요. 다시 시도해 주세요.";
  if (msg.includes("CONFLICT"))
    return "다른 기기에서 변경된 기록이 있어요. 최신 기록을 불러온 뒤 다시 저장해 주세요.";
  if (msg.includes("Failed to fetch"))
    return "서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.";
  return msg;
}
export function downloadJSON(data: Planner) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `day-to-day-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}
export const LOCAL_STORE_KEY = STORE;
