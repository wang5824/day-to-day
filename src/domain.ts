export type Category = { id: string; name: string; color: string };
export type Plan = {
  id: string;
  title: string;
  date: string;
  categoryId: string;
  start: string;
  end: string;
  done: boolean;
  originalDate?: string;
  noteId?: string;
  stepId?: string;
};
export type Routine = Omit<Plan, "date" | "done" | "originalDate" | "noteId" | "stepId"> & {
  startDate: string;
  frequency: "daily" | "weekly" | "monthly" | "yearly";
  weekdays: number[];
};
export type TaskStep = { id: string; title: string; done: boolean };
export type Note = {
  id: string;
  title: string;
  deadline: string;
  body: string;
  done: boolean;
  createdAt: string;
  completedAt?: string;
  steps?: TaskStep[];
};
export type Journal = {
  date: string;
  mood: string;
  body: string;
  updatedAt: string;
};
export type Photo = { id: string; date: string; path: string };
export type Planner = {
  version: 1;
  categories: Category[];
  plans: Plan[];
  routines: Routine[];
  completions: Record<string, boolean>;
  notes: Note[];
  journals: Journal[];
  photos: Photo[];
  dayOrder?: Record<string, string[]>;
  taskOrder?: string[];
};
export type DayItem = Plan & { routineId?: string };
export const COLORS = [
  "#73b39f",
  "#86a8d9",
  "#b297d4",
  "#dea673",
  "#dd8d9d",
  "#6db7be",
  "#a7b677",
  "#8d9aaa",
  "#c59b7c",
  "#7394c1",
];
export const MOODS = [
  ["☀️", "최고"],
  ["🌿", "좋음"],
  ["☁️", "보통"],
  ["🌙", "지침"],
  ["🌧️", "아쉬움"],
];
export const emptyPlanner = (): Planner => ({
  version: 1,
  categories: ["전공 공부", "영어", "자기계발", "일상"].map((name, i) => ({
    id: `category-${i}`,
    name,
    color: COLORS[i],
  })),
  plans: [],
  routines: [],
  completions: {},
  notes: [],
  journals: [],
  photos: [],
});
export function uid(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
export function dateKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function parseDay(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
}
export function shiftDay(s: string, n: number): string {
  const d = parseDay(s);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}
export function validDate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && dateKey(parseDay(s)) === s;
}
export function dateLabel(s: string): string {
  return parseDay(s).toLocaleDateString("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "long",
  });
}
export function relativeDayLabel(date: string, today = dateKey()): string {
  // Date-only ISO strings use UTC, keeping day counts stable across DST changes.
  const days = (Date.parse(date) - Date.parse(today)) / 86_400_000;
  if (days === 0) return "오늘";
  if (days === -1) return "어제";
  if (days === 1) return "내일";
  return days < 0 ? `${-days}일 전` : `${days}일 후`;
}
export function monthDays(year: number, month: number): string[] {
  const first = new Date(year, month, 1, 12);
  const start = shiftDay(dateKey(first), -first.getDay());
  const count =
    Math.ceil((first.getDay() + new Date(year, month + 1, 0).getDate()) / 7) *
    7;
  return Array.from({ length: count }, (_, i) => shiftDay(start, i));
}
export function minutes(s: string): number {
  if (!s) return 0;
  const [h, m] = s.split(":").map(Number);
  return h * 60 + m;
}
export const duration = (p: Pick<Plan, "start" | "end">) =>
  p.start && p.end ? Math.max(0, minutes(p.end) - minutes(p.start)) : 0;
export const durationLabel = (n: number) =>
  `${Math.floor(n / 60)}시간 ${n % 60}분`;
export function occurs(r: Routine, date: string): boolean {
  if (date < r.startDate) return false;
  const d = parseDay(date),
    s = parseDay(r.startDate);
  if (r.frequency === "daily" || r.frequency === "weekly")
    return r.weekdays.includes(d.getDay());
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const day = Math.min(s.getDate(), last);
  if (r.frequency === "monthly") return d.getDate() === day;
  return d.getMonth() === s.getMonth() && d.getDate() === day;
}
export function itemsFor(data: Planner, date: string): DayItem[] {
  return [
    ...data.plans.filter((p) => p.date === date),
    ...data.routines
      .filter((r) => occurs(r, date))
      .map((r) => ({
        ...r,
        id: `${r.id}:${date}`,
        routineId: r.id,
        date,
        done: !!data.completions[`${r.id}:${date}`],
      })),
  ].sort(
    (a, b) =>
      (a.start || "00:00").localeCompare(b.start || "00:00") ||
      a.title.localeCompare(b.title),
  );
}
export function toggleItem(data: Planner, item: DayItem): Planner {
  return item.routineId
    ? { ...data, completions: { ...data.completions, [item.id]: !item.done } }
    : {
        ...data,
        plans: data.plans.map((p) =>
          p.id === item.id ? { ...p, done: !p.done } : p,
        ),
      };
}
export function stats(items: DayItem[]) {
  const done = items.filter((p) => p.done);
  return {
    total: items.length,
    done: done.length,
    percent: items.length ? Math.round((done.length / items.length) * 100) : 0,
    minutes: items.reduce((s, p) => s + duration(p), 0),
    completedMinutes: done.reduce((s, p) => s + duration(p), 0),
  };
}
export const categoryFor = (data: Planner, id: string) =>
  data.categories.find((c) => c.id === id) || {
    id: "",
    name: "미분류",
    color: "#9aa6a1",
  };
export function withoutCategory(data: Planner, id: string): Planner {
  return {
    ...data,
    categories: data.categories.filter((c) => c.id !== id),
    plans: data.plans.map((p) =>
      p.categoryId === id ? { ...p, categoryId: "" } : p,
    ),
    routines: data.routines.map((r) =>
      r.categoryId === id ? { ...r, categoryId: "" } : r,
    ),
  };
}
export function routineLabel(r: Routine): string {
  const d = parseDay(r.startDate);
  if (r.frequency === "monthly")
    return `매월 ${d.getDate()}일 · 없는 날짜는 말일`;
  if (r.frequency === "yearly")
    return `매년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
  return r.weekdays.length === 7
    ? "매일"
    : `매주 ${[1, 2, 3, 4, 5, 6, 0]
        .filter((n) => r.weekdays.includes(n))
        .map((n) => "일월화수목금토"[n])
        .join("·")}`;
}
export function validateTime(start: string, end: string): boolean {
  return (
    (!start && !end) ||
    (/^([01]\d|2[0-3]):[0-5]\d$/.test(start) &&
      /^([01]\d|2[0-3]):[0-5]\d$/.test(end) &&
      minutes(end) > minutes(start))
  );
}
export function assertPlanner(value: unknown): asserts value is Planner {
  const d = value as Planner;
  if (
    !d ||
    d.version !== 1 ||
    !["categories", "plans", "routines", "notes", "journals", "photos"].every(
      (k) => Array.isArray((d as unknown as Record<string, unknown>)[k]),
    ) ||
    typeof d.completions !== "object" ||
    !d.completions
  )
    throw Error("지원하지 않는 데이터 형식이에요.");
  if (d.categories.length > 40) throw Error("카테고리는 최대 40개예요.");
  if (d.taskOrder !== undefined && (!Array.isArray(d.taskOrder) ||
      d.taskOrder.some((id) => typeof id !== "string" || !id) ||
      new Set(d.taskOrder).size !== d.taskOrder.length))
    throw Error("과제·할 일 순서 형식이 올바르지 않아요.");
  if (d.dayOrder !== undefined) {
    if (!d.dayOrder || typeof d.dayOrder !== "object" || Array.isArray(d.dayOrder))
      throw Error("계획 순서 형식이 올바르지 않아요.");
    for (const [date, ids] of Object.entries(d.dayOrder)) {
      if (!validDate(date) || !Array.isArray(ids) ||
          ids.some((id) => typeof id !== "string" || !id) ||
          new Set(ids).size !== ids.length)
        throw Error("계획 순서 형식이 올바르지 않아요.");
    }
  }
  for (const c of d.categories)
    if (
      !c.id ||
      !c.name?.trim() ||
      c.name.length > 40 ||
      !/^#[0-9a-f]{6}$/i.test(c.color)
    )
      throw Error("카테고리 데이터가 올바르지 않아요.");
  for (const p of [...d.plans, ...d.routines])
    if (
      !p.id ||
      !p.title?.trim() ||
      p.title.length > 200 ||
      typeof p.categoryId !== "string" ||
      !validateTime(p.start, p.end)
    )
      throw Error("계획의 제목 또는 시간을 확인해 주세요.");
  for (const p of d.plans)
    if (
      !validDate(p.date) ||
      typeof p.done !== "boolean" ||
      (p.originalDate !== undefined && !validDate(p.originalDate))
    )
      throw Error("계획 날짜가 올바르지 않아요.");
  for (const r of d.routines)
    if (
      !validDate(r.startDate) ||
      !["daily", "weekly", "monthly", "yearly"].includes(r.frequency) ||
      !Array.isArray(r.weekdays) ||
      !r.weekdays.length ||
      r.weekdays.some((n) => !Number.isInteger(n) || n < 0 || n > 6)
    )
      throw Error("루틴의 반복 설정을 확인해 주세요.");
  for (const n of d.notes)
    if (
      !n.id ||
      !n.title?.trim() ||
      n.title.length > 200 ||
      typeof n.body !== "string" ||
      n.body.length > 15000 ||
      (n.deadline && !validDate(n.deadline)) ||
      typeof n.done !== "boolean"
    )
      throw Error("과제·할 일 형식을 확인해 주세요.");
  for (const n of d.notes) {
    if (n.completedAt !== undefined && (typeof n.completedAt !== "string" ||
        !Number.isFinite(Date.parse(n.completedAt))))
      throw Error("과제·할 일 완료 시각이 올바르지 않아요.");
    if (n.steps !== undefined && (!Array.isArray(n.steps) || !n.steps.length || n.steps.length > 100 ||
        n.steps.some((s) => !s || typeof s.id !== "string" || !s.id || typeof s.title !== "string" ||
          !s.title.trim() || s.title.length > 200 || typeof s.done !== "boolean") ||
        new Set(n.steps.map((s) => s.id)).size !== n.steps.length ||
        n.done !== n.steps.every((s) => s.done)))
      throw Error("나눈 할 일의 제목과 완료 상태를 확인해 주세요.");
  }
  const linked = new Set<string>();
  for (const p of d.plans) {
    if (p.noteId === undefined && p.stepId === undefined) continue;
    const note = d.notes.find((n) => n.id === p.noteId);
    const step = note?.steps?.find((s) => s.id === p.stepId);
    if (typeof p.noteId !== "string" || !note ||
        (note.steps ? !step : p.stepId !== undefined))
      throw Error("연결할 과제·할 일이 변경됐어요. 최신 목록에서 다시 선택해 주세요.");
    const key = JSON.stringify([p.noteId, p.stepId]);
    if (linked.has(key)) throw Error("이미 계획에 담은 할 일이에요. 기존 계획의 날짜를 변경해 주세요.");
    linked.add(key);
    if (p.done !== (step ?? note).done) throw Error("연결된 항목과 계획의 완료 상태가 일치하지 않아요.");
  }
  for (const j of d.journals)
    if (
      !validDate(j.date) ||
      typeof j.body !== "string" ||
      j.body.length > 15000 ||
      !MOODS.some((m) => m[1] === j.mood)
    )
      throw Error("일지 형식을 확인해 주세요.");
  for (const p of d.photos)
    if (
      !p.id ||
      !validDate(p.date) ||
      typeof p.path !== "string" ||
      d.photos.filter((x) => x.date === p.date).length > 3
    )
      throw Error("사진은 하루에 3장까지 저장할 수 있어요.");
}
export function layoutTimed(
  items: DayItem[],
): { item: DayItem; column: number; columns: number }[] {
  const sorted = items
    .filter((i) => i.start && i.end)
    .slice()
    .sort(
      (a, b) =>
        minutes(a.start) - minutes(b.start) || minutes(b.end) - minutes(a.end),
    );
  const output: { item: DayItem; column: number; columns: number }[] = [];
  let group: typeof output = [];
  let ends: number[] = [];
  let groupEnd = -1;
  const flush = () => {
    group.forEach((x) => (x.columns = ends.length));
    output.push(...group);
    group = [];
    ends = [];
  };
  for (const item of sorted) {
    const start = minutes(item.start),
      end = minutes(item.end);
    if (start >= groupEnd && group.length) flush();
    let column = ends.findIndex((e) => e <= start);
    if (column < 0) column = ends.length;
    ends[column] = end;
    group.push({ item, column, columns: 1 });
    groupEnd = Math.max(groupEnd, end);
  }
  flush();
  return output;
}
