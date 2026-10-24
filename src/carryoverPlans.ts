import { shiftDay, validDate, type Plan, type Planner } from "./domain";
import { orderedItemsFor, restoreMovedItemOrder } from "./planOrder";

export type CarryoverReceipt = {
  changes: { before: Plan; after: Plan }[];
  sourceOrders: Record<string, string[]>;
};

export function planOriginLabel(plan: Pick<Plan, "date" | "originalDate">): string | null {
  if (!plan.originalDate || plan.originalDate === plan.date) return null;
  // ISO date-only values use UTC, so daylight-saving changes cannot skew the day count.
  const days = (Date.parse(plan.date) - Date.parse(plan.originalDate)) / 86_400_000;
  if (days === 1) return "어제에서 가져옴";
  if (days > 1) return `${days}일 전에서 가져옴`;
  return `${plan.originalDate.replaceAll("-", ".")}에서 가져옴`;
}

export function unfinishedPlans(
  data: Planner,
  today: string,
  includeOlder = false,
): Plan[] {
  const since = shiftDay(today, -7);
  return data.plans
    .filter((plan) =>
      !plan.done && plan.date < today && (includeOlder || plan.date >= since),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
}

export function movePlansToToday(
  data: Planner,
  ids: string[],
  today: string,
  keepTimes = false,
): { data: Planner; receipt: CarryoverReceipt } {
  if (!validDate(today)) throw Error("옮길 날짜를 확인해 주세요.");
  const selected = new Set(ids);
  if (!selected.size) throw Error("옮길 계획을 하나 이상 선택해 주세요.");
  const eligible = new Set(
    unfinishedPlans(data, today, true).map((plan) => plan.id),
  );
  if ([...selected].some((id) => !eligible.has(id)))
    throw Error("선택한 계획이 변경됐어요. 최신 목록을 확인하고 다시 선택해 주세요.");

  const receipt: CarryoverReceipt = { changes: [], sourceOrders: {} };
  const plans = data.plans.map((plan) => {
    if (!selected.has(plan.id)) return plan;
    receipt.sourceOrders[plan.date] ??= orderedItemsFor(data, plan.date).map((item) => item.id);
    const after = {
      ...plan,
      date: today,
      originalDate: plan.originalDate ?? plan.date,
      start: keepTimes ? plan.start : "",
      end: keepTimes ? plan.end : "",
    };
    receipt.changes.push({ before: { ...plan }, after: { ...after } });
    return after;
  });
  return { data: { ...data, plans }, receipt };
}

export function undoCarryover(data: Planner, receipt: CarryoverReceipt): Planner {
  const fields: (keyof Plan)[] = [
    "id", "title", "date", "categoryId", "start", "end", "done", "originalDate", "noteId", "stepId",
  ];
  const current = new Map(data.plans.map((plan) => [plan.id, plan]));
  for (const { after } of receipt.changes) {
    const plan = current.get(after.id);
    if (!plan || fields.some((field) => plan[field] !== after[field]))
      throw Error(
        "옮긴 뒤 수정·완료·삭제된 계획이 있어 되돌릴 수 없어요. 계획에서 날짜를 직접 바꿔 주세요.",
      );
  }
  const originals = new Map(
    receipt.changes.map(({ before }) => [before.id, before]),
  );
  const restored: Planner = {
    ...data,
    plans: data.plans.map((plan) => {
      const original = originals.get(plan.id);
      return original ? { ...original } : plan;
    }),
  };
  return restoreMovedItemOrder(restored, receipt.sourceOrders, [...originals.keys()]);
}
