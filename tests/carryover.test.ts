import test from "node:test";
import assert from "node:assert/strict";
import { assertPlanner, emptyPlanner, type Plan } from "../src/domain";
import { movePlansToToday, undoCarryover, unfinishedPlans } from "../src/carryoverPlans";

const today = "2026-10-22";
const plan = (id: string, date: string, extra: Partial<Plan> = {}): Plan => ({
  id, title: id, date, categoryId: "category-0", start: "09:00", end: "10:00", done: false, ...extra,
});
function fixture() {
  const data = emptyPlanner();
  data.plans = [
    plan("yesterday", "2026-10-21"),
    plan("week", "2026-10-15"),
    plan("older", "2026-10-14"),
    plan("done", "2026-10-21", { done: true }),
    plan("today", today),
    plan("future", "2026-10-23"),
  ];
  data.routines = [{
    id: "routine", title: "매일 반복", categoryId: "category-0", start: "", end: "",
    startDate: "2026-01-01", frequency: "daily", weekdays: [0, 1, 2, 3, 4, 5, 6],
  }];
  return data;
}

test("최근 7일은 어제부터 7일 전까지이며 완료·오늘·미래·루틴을 제외한다", () => {
  assert.deepEqual(unfinishedPlans(fixture(), today).map(p => p.id), ["yesterday", "week"]);
  assert.deepEqual(unfinishedPlans(fixture(), today, true).map(p => p.id), ["yesterday", "week", "older"]);
  const data = emptyPlanner();
  data.plans = [plan("leap", "2024-02-29"), plan("before", "2024-02-22")];
  assert.deepEqual(unfinishedPlans(data, "2024-03-01").map(p => p.id), ["leap"]);
});

test("선택한 계획만 중복 없이 이동하며 기본으로 시간을 지우고 원래 날짜를 보관한다", () => {
  const original = fixture();
  const snapshot = structuredClone(original);
  const moved = movePlansToToday(original, ["yesterday", "week", "week"], today);
  assert.deepEqual(original, snapshot);
  assert.equal(moved.data.plans.length, original.plans.length);
  assert.equal(moved.receipt.changes.length, 2);
  assert.deepEqual(moved.data.plans[0], {
    ...original.plans[0], date: today, start: "", end: "", originalDate: "2026-10-21",
  });
  assert.deepEqual(moved.data.plans.slice(2), original.plans.slice(2));
  assert.deepEqual(moved.data.routines, original.routines);
  assertPlanner(moved.data);
  assert.throws(() => movePlansToToday(moved.data, ["yesterday"], today), /변경/);
});

test("기존 시간을 유지할 수 있고 다시 옮겨도 최초 날짜가 유지된다", () => {
  const first = movePlansToToday(fixture(), ["yesterday"], today, true);
  const second = movePlansToToday(first.data, ["yesterday"], "2026-10-23", true);
  assert.equal(second.data.plans[0].originalDate, "2026-10-21");
  assert.equal(second.data.plans[0].start, "09:00");
  assert.equal(second.data.plans[0].end, "10:00");
  assert.deepEqual(undoCarryover(second.data, second.receipt), first.data);
});

test("빈 선택·삭제·완료·당일 변경된 선택은 전체 이동을 거절한다", () => {
  const data = fixture();
  for (const ids of [[], ["yesterday", "missing"], ["done"], ["today"], ["future"], ["routine"]]) {
    assert.throws(() => movePlansToToday(data, ids, today));
  }
  assert.throws(() => movePlansToToday(data, ["yesterday"], "2026-02-30"));
});

test("되돌리기는 날짜·시간·메타데이터를 복원하며 다른 계획의 변경을 보존한다", () => {
  const data = fixture();
  const moved = movePlansToToday(data, ["yesterday", "week"], today);
  const latest = structuredClone(moved.data);
  latest.plans[2].title = "별도로 수정한 계획";
  latest.plans.push(plan("new", today));
  const restored = undoCarryover(latest, moved.receipt);
  assert.deepEqual(restored.plans.slice(0, 2), data.plans.slice(0, 2));
  assert.equal(restored.plans[2].title, "별도로 수정한 계획");
  assert.equal(restored.plans.at(-1)?.id, "new");
  assert.equal(restored.plans[0].originalDate, undefined);
  assert.equal(latest.plans[0].date, today);
});

test("옮긴 뒤 수정·완료·삭제한 계획은 되돌리기로 덮어쓰거나 되살리지 않는다", () => {
  const moved = movePlansToToday(fixture(), ["yesterday", "week"], today);
  for (const change of [{ title: "수정" }, { done: true }, { date: "2026-10-23" }, { categoryId: "" }]) {
    const latest = structuredClone(moved.data);
    latest.plans[0] = { ...latest.plans[0], ...change };
    const snapshot = structuredClone(latest);
    assert.throws(() => undoCarryover(latest, moved.receipt), /되돌릴 수 없어/);
    assert.deepEqual(latest, snapshot);
  }
  const latest = { ...moved.data, plans: moved.data.plans.filter(p => p.id !== "yesterday") };
  assert.throws(() => undoCarryover(latest, moved.receipt), /되돌릴 수 없어/);
});

test("기존 데이터는 그대로 읽고 원래 예정일의 잘못된 날짜는 거절한다", () => {
  const data = fixture();
  assertPlanner(data);
  data.plans[0].originalDate = "2026-02-30";
  assert.throws(() => assertPlanner(data), /날짜/);
});
