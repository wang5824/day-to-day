import { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { assertPlanner, emptyPlanner, type Planner } from "./domain";
import { reconcileDayOrder } from "./planOrder";
import { maintainTasks, reconcileTasks } from "./tasks";
import {
  supabase,
  readLocal,
  saveLocal,
  loadCloud,
  saveCloud,
  getProfile,
  message,
  LOCAL_STORE_KEY,
  type Stored,
  type Profile,
} from "./api";
export function usePlanner() {
  const [user, setUser] = useState<User | null>(null),
    [authReady, setAuthReady] = useState(!supabase);
  const [stored, setStored] = useState<Stored>({
    data: emptyPlanner(),
    revision: 0,
  });
  const [profile, setProfile] = useState<Profile | null>(null),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const ref = useRef(stored),
    lock = useRef(false),
    storedOwner = useRef<string | null | undefined>(undefined),
    owner = useRef<string | null>(null);
  ref.current = stored;
  owner.current = user?.id || null;
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) setError(message(error));
      setUser(data.session?.user || null);
      setAuthReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
      setAuthReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  const refresh = useCallback(async (): Promise<Stored | undefined> => {
    if (lock.current || (supabase && !user)) return;
    const id = owner.current;
    try {
      const [next, p] = await Promise.all([
        supabase
          ? loadCloud(storedOwner.current === id ? ref.current : undefined)
          : Promise.resolve().then(readLocal),
        supabase ? getProfile() : Promise.resolve(null),
      ]);
      if (id !== owner.current || lock.current) return;
      if (storedOwner.current === id && next.revision < ref.current.revision)
        return ref.current;
      storedOwner.current = id;
      ref.current = next;
      setStored(next);
      if (p) setProfile(p);
      setError("");
      return next;
    } catch (e) {
      if (id === owner.current) setError(message(e));
      return undefined;
    }
  }, [user?.id]);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setProfile(null);
    setError("");
    storedOwner.current = undefined;
    if (!authReady) return;
    if (supabase && !user) {
      setLoading(false);
      return;
    }
    const id = user?.id || null;
    Promise.all([
      supabase ? loadCloud() : Promise.resolve().then(readLocal),
      supabase
        ? getProfile()
        : Promise.resolve({
            id: "local",
            display_name: localStorage.getItem("day-to-day-name") || "나",
            friend_code: "",
            share_tasks: false,
          }),
    ])
      .then(([s, p]) => {
        if (active && owner.current === id) {
          if (storedOwner.current === id && s.revision < ref.current.revision) return;
          storedOwner.current = id;
          ref.current = s;
          setStored(s);
          setProfile(p);
        }
      })
      .catch((e) => {
        if (active) setError(message(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id, authReady]);
  useEffect(() => {
    const onFocus = () => void refresh();
    const onStorage = (e: StorageEvent) => {
      if (e.key === LOCAL_STORE_KEY) void refresh();
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener("storage", onStorage);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 30000);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("storage", onStorage);
      clearInterval(timer);
    };
  }, [refresh]);
  const commit = useCallback(async (change: (prev: Planner) => Planner) => {
    if (lock.current) throw Error("앞선 저장이 끝나면 다시 시도해 주세요.");
    lock.current = true;
    setBusy(true);
    const id = owner.current;
    try {
      const next = reconcileDayOrder(ref.current.data, reconcileTasks(ref.current.data, change(ref.current.data)));
      assertPlanner(next);
      const saved = supabase
        ? await saveCloud(next, ref.current.revision)
        : saveLocal(next, ref.current.revision);
      if (id === owner.current) {
        ref.current = saved;
        setStored(saved);
        setError("");
      }
    } catch (e) {
      setError(message(e));
      throw e;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    if (loading || storedOwner.current !== owner.current) return;
    const cleanup = () => {
      if (lock.current || storedOwner.current !== owner.current ||
          maintainTasks(ref.current.data) === ref.current.data) return;
      // Use the normal revision-checked save path so another device's edits are never overwritten.
      void commit(maintainTasks).catch(() => { /* commit exposes the error and the next refresh retries */ });
    };
    cleanup();
    const timer = setInterval(cleanup, 30000);
    return () => clearInterval(timer);
  }, [loading, stored, commit]);
  return {
    user,
    authReady,
    data: stored.data,
    revision: stored.revision,
    profile,
    setProfile,
    loading,
    busy,
    error,
    refresh,
    commit,
  };
}
