import test from "node:test";
import assert from "node:assert/strict";
import { assertPlanner, emptyPlanner, toggleItem, type Note, type Plan, type Planner } from "../src/domain";
import { deleteTask, reconcileTasks, savePlan, saveTask, taskPlan, toggleTask, deadlineLabel } from "../src/tasks";
import { reconcileDayOrder } from "../src/planOrder";
import { movePlansToToday, undoCarryover } from "../src/carryoverPlans";

const note = (): Note => ({ id: "task", title: "보고서", deadline: "2026-10-25", body: "제출 메모", done: false, createdAt: "2026-10-20T00:00:00Z" });
const plan = (id = "p", stepId?: string): Plan => ({ id, title: "보고서", date: "2026-10-21", categoryId: "", start: "", end: "", done: false, noteId: "task", ...(stepId ? { stepId } : {}) });
function commit(prev: Planner, next: Planner) {
  const result = reconcileDayOrder(prev, reconcileTasks(prev, next));
  assertPlanner(result);
  return result;
}
function single() {
  const data = emptyPlanner();
  data.notes = [note()];
  return commit(data, { ...data, plans: [plan()] });
}
function split(data: Planner) {
  return commit(data, saveTask(data, { ...data.notes[0], steps: [
    { id: "s1", title: "자료 조사", done: false },
    { id: "s2", title: "최종 제출", done: false },
  ] }));
}

test("기존 메모는 그대로 열리고 일반 과제 완료·취소는 양방향으로 연동", () => {
  let data = single();
  data = commit(data, toggleItem(data, data.plans[0]));
  assert.equal(data.notes[0].done, true);
  data = commit(data, toggleTask(data, "task"));
  assert.equal(data.plans[0].done, false);
  data = commit(data, toggleTask(data, "task"));
  assert.equal(data.plans[0].done, true);
  data = commit(data, toggleItem(data, data.plans[0]));
  assert.equal(data.notes[0].done, false);
  assert.equal(data.notes[0].body, "제출 메모");
  assertPlanner(JSON.parse(JSON.stringify(data)));
});

test("이미 완료한 계획을 나눠도 날짜·순서·완료 기록을 첫 할 일로 유지", () => {
  let data = single();
  data = commit(data, toggleTask(data, "task"));
  data = split(data);
  assert.equal(data.notes[0].done, false);
  assert.equal(data.notes[0].steps![0].done, true);
  assert.equal(data.plans[0].stepId, "s1");
  assert.equal(data.plans[0].date, "2026-10-21");
  assert.equal(data.plans[0].title, "자료 조사");
  assert.equal(data.plans[0].done, true);
  assert.deepEqual(data.dayOrder!["2026-10-21"], ["p"]);
});

test("일정 없는 할 일도 남아 있으면 미완료, 모두 끝나면 완료, 하나 취소하면 재개", () => {
  let data = split(single());
  data = commit(data, toggleItem(data, data.plans[0]));
  assert.equal(data.notes[0].done, false);
  data = commit(data, toggleTask(data, "task", "s2"));
  assert.equal(data.notes[0].done, true);
  data = commit(data, toggleItem(data, data.plans[0]));
  assert.equal(data.notes[0].done, false);
  data = commit(data, toggleTask(data, "task"));
  assert(data.notes[0].steps!.every((s) => s.done));
  assert(data.plans.every((p) => p.done));
});

test("하위 할 일마다 다른 날짜에 계획하고 중복·잘못된 연결은 거부", () => {
  let data = split(single());
  data = commit(data, { ...data, plans: [...data.plans, { ...plan("p2", "s2"), date: "2026-10-23" }] });
  assert.equal(taskPlan(data, "task", "s2")!.date, "2026-10-23");
  assert.throws(() => commit(data, { ...data, plans: [...data.plans, plan("duplicate", "s2")] }), /이미 계획/);
  assert.throws(() => commit(data, { ...data, plans: [...data.plans, plan("missing", "missing")] }), /연결할/);
  assert.throws(() => commit(data, { ...data, plans: [...data.plans, plan("parent")] }), /연결할/);
});

test("계획 삭제는 과제를 미완료로 남기며 다시 계획할 수 있음", () => {
  let data = single();
  data = commit(data, toggleTask(data, "task"));
  data = commit(data, { ...data, plans: [] });
  assert.equal(data.notes[0].done, false);
  assert.equal(taskPlan(data, "task"), undefined);
  data = commit(data, { ...data, plans: [plan("new")] });
  assert.equal(data.notes.length, 1);
});

test("과제·하위 할 일 삭제는 기존 하루 계획을 독립 기록으로 보존", () => {
  let data = split(single());
  data = commit(data, saveTask(data, { ...data.notes[0], steps: data.notes[0].steps!.slice(1) }));
  assert.equal(data.plans[0].noteId, undefined);
  assert.equal(data.plans[0].stepId, undefined);
  data = commit(data, { ...data, plans: [...data.plans, plan("p2", "s2")] });
  data = commit(data, deleteTask(data, "task"));
  assert.equal(data.notes.length, 0);
  assert.equal(data.plans.length, 2);
  assert(data.plans.every((p) => !p.noteId && !p.stepId));
});

test("완료 후 단계 추가 시 다시 미완료, 제목 수정도 연결 계획과 일치", () => {
  let data = split(single());
  data = commit(data, toggleTask(data, "task"));
  data = commit(data, saveTask(data, { ...data.notes[0], steps: [...data.notes[0].steps!, { id: "s3", title: "추가 검토", done: false }] }));
  assert.equal(data.notes[0].done, false);
  data = commit(data, { ...data, plans: data.plans.map((p) => ({ ...p, title: "논문 조사" })) });
  assert.equal(data.notes[0].steps![0].title, "논문 조사");
  const draft = structuredClone(data.notes[0]);
  data = commit(data, toggleTask(data, "task", "s1"));
  data = commit(data, saveTask(data, { ...draft, title: "보고서 수정" }));
  assert.equal(data.notes[0].steps![0].done, false);
});

test("마감 표현은 일 단위로 계산", () => {
  assert.equal(deadlineLabel("2026-10-25", "2026-10-22"), "D-3");
  assert.equal(deadlineLabel("2026-10-22", "2026-10-22"), "오늘 마감");
  assert.equal(deadlineLabel("2026-10-20", "2026-10-22"), "마감 2일 지남");
});

test("수정창을 연 뒤 바뀐 완료 상태는 보존하고 새 중복 연결은 차단", () => {
  let data = single();
  const draft = { ...data.plans[0], title: "제목 수정" };
  data = commit(data, toggleTask(data, "task"));
  data = commit(data, savePlan(data, draft));
  assert.equal(data.plans[0].done, true);
  assert.equal(data.notes[0].done, true);
  assert.throws(() => savePlan(data, plan("other")), /이미 계획/);
  data = commit(data, { ...data, plans: [] });
  data = commit(data, toggleTask(data, "task"));
  assert.throws(() => savePlan(data, plan("other")), /이미 완료/);
});

test("이월·되돌리기 후에도 과제 연결을 유지하고 변경된 연결은 덮어쓰지 않음", () => {
  let data = single();
  const moved = movePlansToToday(data, ["p"], "2026-10-22");
  data = commit(data, moved.data);
  const restored = commit(data, undoCarryover(data, moved.receipt));
  assert.equal(restored.plans[0].noteId, "task");
  assert.equal(restored.plans[0].date, "2026-10-21");
  data = split(data);
  assert.throws(() => undoCarryover(data, moved.receipt), /되돌릴 수 없어/);
  data = commit(data, toggleItem(data, data.plans[0]));
  assert.equal(data.notes[0].steps![0].done, true);
});
