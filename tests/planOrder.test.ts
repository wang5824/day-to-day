import test from "node:test";
import assert from "node:assert/strict";
import { assertPlanner, emptyPlanner, itemsFor, toggleItem, type Plan, type Planner } from "../src/domain";
import { orderedItemsFor, reconcileDayOrder, setDayItemOrder } from "../src/planOrder";
import { movePlansToToday, undoCarryover } from "../src/carryoverPlans";

const date = "2026-10-22";
const plan = (id: string, start = "09:00", day = date): Plan => ({
  id, title: id, date: day, start, end: start ? "23:00" : "", done: false, categoryId: "category-0",
});
function fixture(): Planner {
  const data = emptyPlanner();
  data.plans = [plan("a", "08:00"), plan("b", "09:00"), plan("c", "10:00")];
  data.routines = [{
    id: "r", title: "루틴", startDate: "2026-01-01", start: "11:00", end: "12:00",
    categoryId: "category-0", weekdays: [0, 1, 2, 3, 4, 5, 6], frequency: "daily",
  }];
  return data;
}
const ids = (data: Planner, day = date) => orderedItemsFor(data, day).map(item => item.id);
const commit = (data: Planner, next: Planner) => {
  const result = reconcileDayOrder(data, next);
  assertPlanner(result);
  return result;
};

test("기존 기록은 시간순으로 읽고 날짜별 순서는 타임라인 순서와 독립적이다", () => {
  const data = fixture();
  const original = ids(data);
  const moved = setDayItemOrder(data, date, [`r:${date}`, "c", "a", "b"]);
  assert.deepEqual(ids(data), original);
  assert.deepEqual(ids(moved), [`r:${date}`, "c", "a", "b"]);
  assert.deepEqual(itemsFor(moved, date).map(item => item.id), original);
  assert.deepEqual(ids(moved, "2026-10-23"), ["r:2026-10-23"]);
  assert.deepEqual(ids(JSON.parse(JSON.stringify(moved))), ids(moved));
});

test("필터된 항목만 순서를 바꾸며 숨겨진 항목의 위치는 유지한다", () => {
  const data = fixture();
  const moved = setDayItemOrder(data, date, ["c", "a"]);
  assert.deepEqual(ids(moved), ["c", "b", "a", `r:${date}`]);
  assert.throws(() => setDayItemOrder(data, date, ["a", "a"]), /변경/);
  assert.throws(() => setDayItemOrder(data, date, ["missing"]), /변경/);
});

test("순서를 아직 조정하지 않은 날짜에서도 새 계획은 맨 아래에 추가된다", () => {
  const data = fixture();
  const next = commit(data, { ...data, plans: [...data.plans, plan("new", "")] });
  assert.deepEqual(ids(next), ["a", "b", "c", `r:${date}`, "new"]);
});

test("완료 체크와 제목·시간 편집은 사용자가 정한 순서를 바꾸지 않는다", () => {
  let data = setDayItemOrder(fixture(), date, ["c", "b", `r:${date}`, "a"]);
  const original = ids(data);
  data = commit(data, toggleItem(data, orderedItemsFor(data, date)[0]));
  data = commit(data, {
    ...data,
    plans: [...data.plans.filter(p => p.id !== "b"), { ...data.plans[1], title: "수정", start: "00:00", end: "01:00" }],
  });
  assert.deepEqual(ids(data), original);
  data = commit(data, toggleItem(data, orderedItemsFor(data, date)[2]));
  assert.deepEqual(ids(data), original);
});

test("날짜 변경·삭제 시 낡은 항목을 정리하고 새 날짜의 마지막에 붙인다", () => {
  const data = setDayItemOrder(fixture(), date, ["b", "c", "a", `r:${date}`]);
  const next = commit(data, {
    ...data,
    plans: data.plans.filter(p => p.id !== "a").map(p => p.id === "b" ? { ...p, date: "2026-10-23" } : p),
  });
  assert.deepEqual(ids(next), ["c", `r:${date}`]);
  assert.deepEqual(next.dayOrder?.[date], ["c", `r:${date}`]);
  assert.deepEqual(ids(next, "2026-10-23"), ["r:2026-10-23", "b"]);
});

test("반복 루틴 추가·요일 변경은 저장된 날짜별 순서를 보존하고 유효 항목만 남긴다", () => {
  const data = setDayItemOrder(fixture(), date, ["b", `r:${date}`, "a", "c"]);
  const next = commit(data, {
    ...data,
    routines: [{ ...data.routines[0], weekdays: [0] }, { ...data.routines[0], id: "r2", start: "00:00", end: "01:00" }],
  });
  assert.deepEqual(ids(next), ["b", "a", "c", `r2:${date}`]);
});

test("가져온 계획은 오늘의 끝에 붙고 되돌리면 원래 날짜의 순서를 복원한다", () => {
  let data = fixture();
  data.plans.push(plan("old1", "", "2026-10-21"), plan("old2", "", "2026-10-21"));
  data = setDayItemOrder(data, "2026-10-21", ["old2", "old1", "r:2026-10-21"]);
  data = setDayItemOrder(data, date, ["c", "b", "a", `r:${date}`]);
  const result = movePlansToToday(data, ["old2"], date);
  let next = commit(data, result.data);
  assert.deepEqual(ids(next), ["c", "b", "a", `r:${date}`, "old2"]);
  next = commit(next, { ...next, plans: [...next.plans, plan("later", "", "2026-10-21")] });
  const restored = commit(next, undoCarryover(next, result.receipt));
  assert.deepEqual(ids(restored, "2026-10-21"), ["old2", "old1", "r:2026-10-21", "later"]);
  assert.deepEqual(ids(restored), ids(data));
});

test("되돌릴 때 이전 날짜에서 별도로 조정한 다른 항목의 순서는 덮어쓰지 않는다", () => {
  let data = fixture();
  data.plans.push(plan("x", "", "2026-10-21"), plan("y", "", "2026-10-21"), plan("z", "", "2026-10-21"));
  data = setDayItemOrder(data, "2026-10-21", ["x", "y", "z", "r:2026-10-21"]);
  const moved = movePlansToToday(data, ["y"], date);
  let next = commit(data, moved.data);
  next = setDayItemOrder(next, "2026-10-21", ["z", "x", "r:2026-10-21"]);
  const restored = commit(next, undoCarryover(next, moved.receipt));
  assert.deepEqual(ids(restored, "2026-10-21").filter(id => id !== "y"), ["z", "x", "r:2026-10-21"]);
});

test("잘못된 순서 데이터를 거절하고 기존 무순서 데이터는 허용한다", () => {
  const data = fixture();
  assertPlanner(data);
  for (const value of [null, [], { nope: [] }, { [date]: ["a", "a"] }, { [date]: [5] }]) {
    assert.throws(() => assertPlanner({ ...data, dayOrder: value }), /순서/);
  }
});
