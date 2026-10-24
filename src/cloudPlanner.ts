import type { SupabaseClient } from "@supabase/supabase-js";
import { assertPlanner, emptyPlanner, type Planner } from "./domain";

export type Stored = { data: Planner; revision: number };

// Only pass a snapshot that has already been loaded for the current account.
export async function loadPlannerState(
  client: SupabaseClient,
  previous?: Stored,
): Promise<Stored> {
  if (previous) {
    const { data, error } = await client
      .from("planner_states")
      .select("revision")
      .maybeSingle();
    if (error) throw error;
    if ((data?.revision ?? 0) === previous.revision) return previous;
  }

  const { data, error } = await client
    .from("planner_states")
    .select("data,revision")
    .maybeSingle();
  if (error) throw error;
  if (!data) return { data: emptyPlanner(), revision: 0 };
  assertPlanner(data.data);
  return data as Stored;
}
