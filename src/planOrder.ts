import { dateKey, itemsFor, validDate, type DayItem, type Planner } from "./domain";

export function orderedItemsFor(data: Planner, date: string): DayItem[] {
  const items = itemsFor(data, date);
  const order = new Map((data.dayOrder?.[date] ?? []).map((id, index) => [id, index]));
  return items.sort((a, b) =>
    (order.get(a.id) ?? order.size) - (order.get(b.id) ?? order.size),
  );
}

// Replace only the visible slots: category-filtered moves leave hidden items in place.
export function setDayItemOrder(data: Planner, date: string, visibleIds: string[]): Planner {
  if (!validDate(date)) throw Error("순서를 바꿀 날짜를 확인해 주세요.");
  const items = orderedItemsFor(data, date);
  const current = new Set(items.map((item) => item.id));
  const selected = new Set(visibleIds);
  if (selected.size !== visibleIds.length || visibleIds.some((id) => !current.has(id)))
    throw Error("계획 목록이 변경됐어요. 최신 목록에서 다시 순서를 바꿔 주세요.");
  let index = 0;
  const order = items.map((item) => selected.has(item.id) ? visibleIds[index++] : item.id);
  return { ...data, dayOrder: { ...data.dayOrder, [date]: order } };
}

// Capture the existing order before additions or date changes, then append new items.
export function reconcileDayOrder(previous: Planner, next: Planner): Planner {
  if (previous.plans === next.plans && previous.routines === next.routines) return next;
  const dates = new Set<string>();
  const oldPlans = new Map(previous.plans.map((plan) => [plan.id, plan]));
  for (const plan of next.plans) {
    const old = oldPlans.get(plan.id);
    if (old !== plan) {
      dates.add(plan.date);
      if (old) dates.add(old.date);
    }
    oldPlans.delete(plan.id);
  }
  for (const plan of oldPlans.values()) dates.add(plan.date);
  if (previous.routines !== next.routines) {
    dates.add(dateKey());
    for (const date of Object.keys(previous.dayOrder ?? {})) dates.add(date);
    for (const plan of [...previous.plans, ...next.plans]) dates.add(plan.date);
    for (const routine of [...previous.routines, ...next.routines]) dates.add(routine.startDate);
  }
  const dayOrder = { ...next.dayOrder };
  for (const date of dates) {
    const available = itemsFor(next, date).map((item) => item.id);
    const valid = new Set(available);
    const baseline = dayOrder[date] ?? orderedItemsFor(previous, date).map((item) => item.id);
    const kept = baseline.filter((id) => valid.has(id));
    const present = new Set(kept);
    const order = [...kept, ...available.filter((id) => !present.has(id))];
    if (order.length) dayOrder[date] = order;
    else delete dayOrder[date];
  }
  return { ...next, dayOrder };
}

export function restoreMovedItemOrder(
  data: Planner,
  sourceOrders: Record<string, string[]>,
  restoredIds: string[],
): Planner {
  if (!data.dayOrder) return data;
  const restored = new Set(restoredIds);
  let result = data;
  for (const [date, original] of Object.entries(sourceOrders)) {
    const available = orderedItemsFor(result, date).map((item) => item.id);
    const order = available.filter((id) => !restored.has(id));
    original.forEach((id, index) => {
      if (!restored.has(id) || !available.includes(id)) return;
      const following = original.slice(index + 1).find((other) => order.includes(other));
      const preceding = original.slice(0, index).reverse().find((other) => order.includes(other));
      const position = following !== undefined ? order.indexOf(following)
        : preceding !== undefined ? order.indexOf(preceding) + 1 : order.length;
      order.splice(position, 0, id);
    });
    result = setDayItemOrder(result, date, order);
  }
  return result;
}
