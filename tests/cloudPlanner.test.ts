import test from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { emptyPlanner } from "../src/domain";
import { loadPlannerState, type Stored } from "../src/cloudPlanner";

function server(replies: { body: unknown; status?: number }[]) {
  const selects: string[] = [];
  const client = createClient("https://planner.example", "test-publishable-key", {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: async (input) => {
        const url = new URL(String(input));
        assert.equal(url.pathname, "/rest/v1/planner_states");
        selects.push(url.searchParams.get("select")!);
        const reply = replies.shift();
        assert(reply, "Unexpected extra request");
        return new Response(JSON.stringify(reply.body), {
          status: reply.status ?? 200,
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  });
  return { client, selects };
}

test("최초 조회는 변경 번호 확인 없이 전체 기록을 받는다", async () => {
  const saved = { data: emptyPlanner(), revision: 7 };
  const { client, selects } = server([{ body: [saved] }]);
  assert.deepEqual(await loadPlannerState(client), saved);
  assert.deepEqual(selects, ["data,revision"]);
});

test("변경이 없으면 전체 기록을 요청하지 않고 기존 객체를 유지한다", async () => {
  const previous = { data: emptyPlanner(), revision: 7 };
  const { client, selects } = server([{ body: [{ revision: 7 }] }]);
  assert.equal(await loadPlannerState(client, previous), previous);
  assert.deepEqual(selects, ["revision"]);
});

test("변경 감지 뒤 전체 응답의 데이터와 번호를 함께 사용한다", async () => {
  const previous = { data: emptyPlanner(), revision: 7 };
  const next = { data: emptyPlanner(), revision: 9 };
  next.data.plans.push({ id: "p1", title: "다른 기기에서 추가", date: "2026-10-23", start: "", end: "", categoryId: "", done: false });
  // Another write can happen between the revision check and the full read.
  const { client, selects } = server([{ body: [{ revision: 8 }] }, { body: [next] }]);
  assert.deepEqual(await loadPlannerState(client, previous), next);
  assert.equal(previous.revision, 7);
  assert.equal(previous.data.plans.length, 0);
  assert.deepEqual(selects, ["revision", "data,revision"]);
});

test("저장한 적 없는 계정도 두 번째부터는 변경 번호만 확인한다", async () => {
  const { client, selects } = server([{ body: [] }, { body: [] }]);
  const initial = await loadPlannerState(client);
  assert.equal(initial.revision, 0);
  assert.equal(await loadPlannerState(client, initial), initial);
  assert.deepEqual(selects, ["data,revision", "revision"]);
});

test("첫 저장이 다른 기기에서 발생하면 빈 상태에서 최신 기록으로 갱신한다", async () => {
  const previous = { data: emptyPlanner(), revision: 0 };
  const next = { data: emptyPlanner(), revision: 1 };
  const { client, selects } = server([{ body: [{ revision: 1 }] }, { body: [next] }]);
  assert.deepEqual(await loadPlannerState(client, previous), next);
  assert.deepEqual(selects, ["revision", "data,revision"]);
});

test("조회 실패는 변경 없음으로 취급하지 않고 재시도할 수 있다", async () => {
  const previous = { data: emptyPlanner(), revision: 7 };
  const { client, selects } = server([
    { status: 403, body: { message: "permission denied", code: "42501" } },
    { body: [{ revision: 7 }] },
  ]);
  await assert.rejects(loadPlannerState(client, previous), { message: "permission denied" });
  assert.equal(await loadPlannerState(client, previous), previous);
  assert.deepEqual(selects, ["revision", "revision"]);
});

test("변경된 전체 기록 조회 실패 후에도 다음 조회에서 다시 받는다", async () => {
  const previous: Stored = { data: emptyPlanner(), revision: 7 };
  const next = { data: emptyPlanner(), revision: 8 };
  const { client, selects } = server([
    { body: [{ revision: 8 }] },
    { status: 403, body: { message: "permission denied", code: "42501" } },
    { body: [{ revision: 8 }] },
    { body: [next] },
  ]);
  await assert.rejects(loadPlannerState(client, previous));
  assert.deepEqual(await loadPlannerState(client, previous), next);
  assert.deepEqual(selects, ["revision", "data,revision", "revision", "data,revision"]);
});
