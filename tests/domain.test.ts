import test from "node:test";
import assert from "node:assert/strict";
import {
  emptyPlanner,
  occurs,
  itemsFor,
  toggleItem,
  stats,
  monthDays,
  validDate,
  validateTime,
  layoutTimed,
  withoutCategory,
  type Routine,
  type DayItem,
} from "../src/domain";
const routine: Routine = {
  id: "r1",
  title: "반복",
  categoryId: "category-0",
  start: "09:00",
  end: "10:00",
  startDate: "2026-01-31",
  frequency: "monthly",
  weekdays: [0, 1, 2, 3, 4, 5, 6],
};
test("월말 반복은 짧은 달의 말일에 나타나며 시작일 이전에는 나타나지 않는다", () => {
  assert(occurs(routine, "2026-02-28"));
  assert(!occurs(routine, "2026-02-27"));
  assert(occurs(routine, "2026-04-30"));
  assert(!occurs(routine, "2025-12-31"));
});
test("윤년 2월 29일 연간 루틴은 평년에 2월 28일에 나타난다", () => {
  const r = {
    ...routine,
    frequency: "yearly" as const,
    startDate: "2024-02-29",
  };
  assert(occurs(r, "2025-02-28"));
  assert(occurs(r, "2028-02-29"));
  assert(!occurs(r, "2028-02-28"));
  assert(!occurs(r, "2025-03-29"));
});
test("요일 필터와 완료 기록은 날짜별로 독립적이다", () => {
  let d = emptyPlanner();
  d.routines = [
    {
      ...routine,
      startDate: "2026-10-19",
      frequency: "weekly",
      weekdays: [1, 3, 5],
    },
  ];
  assert.equal(itemsFor(d, "2026-10-20").length, 0);
  const mon = itemsFor(d, "2026-10-19")[0];
  d = toggleItem(d, mon);
  assert.equal(itemsFor(d, "2026-10-19")[0].done, true);
  assert.equal(itemsFor(d, "2026-10-21")[0].done, false);
  assert.equal(stats(itemsFor(d, "2026-10-19")).completedMinutes, 60);
});
test("자정·유효 날짜·역전 시간과 하루 종일을 구분한다", () => {
  assert(validDate("2024-02-29"));
  assert(!validDate("2025-02-29"));
  assert(validateTime("", ""));
  assert(validateTime("00:00", "01:00"));
  assert(!validateTime("23:00", "01:00"));
  assert(!validateTime("09:00", "09:00"));
  assert(!validateTime("24:00", "25:00"));
});
test("달력은 완전한 주 단위로 생성된다", () => {
  const days = monthDays(2026, 9);
  assert.equal(days[0], "2026-09-27");
  assert.equal(days.at(-1), "2026-10-31");
  assert.equal(days.length % 7, 0);
  assert.equal(monthDays(2026, 7).length, 42);
});
test("겹친 시간 일정은 다른 열에 배치되고 연속 일정은 열을 재사용한다", () => {
  const item = (id: string, start: string, end: string): DayItem => ({
    id,
    title: id,
    start,
    end,
    date: "2026-10-22",
    done: false,
    categoryId: "",
  });
  const result = layoutTimed([
    item("a", "09:00", "11:00"),
    item("b", "10:00", "12:00"),
    item("c", "12:00", "13:00"),
  ]);
  assert.deepEqual(
    result.map((r) => [r.column, r.columns]),
    [
      [0, 2],
      [1, 2],
      [0, 1],
    ],
  );
});
test("카테고리를 삭제해도 계획·루틴은 미분류로 보존된다", () => {
  const d = emptyPlanner();
  d.routines = [routine];
  d.plans = [
    {
      id: "p",
      title: "계획",
      categoryId: "category-0",
      date: "2026-10-22",
      start: "",
      end: "",
      done: false,
    },
  ];
  const next = withoutCategory(d, "category-0");
  assert.equal(next.plans.length, 1);
  assert.equal(next.plans[0].categoryId, "");
  assert.equal(next.routines[0].categoryId, "");
});
