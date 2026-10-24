import { dateKey, type Note, type Plan, type Planner } from "./domain";

export function taskPlan(data: Planner, noteId: string, stepId?: string) {
  return data.plans.find((p) => p.noteId === noteId && p.stepId === stepId);
}

export function savePlan(data: Planner, plan: Plan): Planner {
  const previous = data.plans.find((p) => p.id === plan.id);
  if (plan.noteId) {
    const note = data.notes.find((n) => n.id === plan.noteId);
    const unit = note?.steps ? note.steps.find((s) => s.id === plan.stepId) : note;
    if (!unit) throw Error("연결할 과제·할 일이 변경됐어요. 최신 목록에서 다시 선택해 주세요.");
    const linked = taskPlan(data, plan.noteId, plan.stepId);
    if (linked && linked.id !== plan.id) throw Error("이미 계획에 담은 할 일이에요. 기존 계획의 날짜를 변경해 주세요.");
    if (!previous && unit.done) throw Error("이미 완료된 할 일이에요. 과제·할 일 목록을 다시 확인해 주세요.");
  }
  return { ...data, plans: [...data.plans.filter((p) => p.id !== plan.id),
    { ...plan, done: previous?.done ?? plan.done }] };
}

export function deadlineLabel(deadline: string, today = dateKey()) {
  if (!deadline) return "마감일 없음";
  const days = Math.round((Date.parse(deadline) - Date.parse(today)) / 86_400_000);
  return days < 0 ? `마감 ${-days}일 지남` : days === 0 ? "오늘 마감" : `D-${days}`;
}

function updateUnit(note: Note, plan: Plan, done: boolean, title?: string): Note {
  if (!note.steps) return { ...note, done };
  const steps = note.steps.map((s) => s.id === plan.stepId
    ? { ...s, done, ...(title ? { title } : {}) } : s);
  return { ...note, steps, done: steps.every((s) => s.done) };
}

// Run in the same save transaction as every plan mutation, including carryover.
export function reconcileTasks(previous: Planner, next: Planner): Planner {
  let notes = next.notes;
  const oldPlans = new Map(previous.plans.map((p) => [p.id, p]));
  for (const plan of next.plans) {
    const old = oldPlans.get(plan.id);
    if (plan.noteId && (!old || old.noteId !== plan.noteId || old.stepId !== plan.stepId ||
        old.done !== plan.done || old.title !== plan.title)) {
      notes = notes.map((n) => n.id === plan.noteId ? updateUnit(n, plan, plan.done, plan.title) : n);
    }
    oldPlans.delete(plan.id);
  }
  for (const removed of oldPlans.values()) {
    if (removed.noteId && !taskPlan(next, removed.noteId, removed.stepId))
      notes = notes.map((n) => n.id === removed.noteId ? updateUnit(n, removed, false) : n);
  }
  return notes === next.notes ? next : { ...next, notes };
}

export function toggleTask(data: Planner, noteId: string, stepId?: string): Planner {
  const note = data.notes.find((n) => n.id === noteId);
  if (!note) throw Error("과제·할 일을 찾을 수 없어요. 목록을 새로 불러와 주세요.");
  const unit = stepId ? note.steps?.find((s) => s.id === stepId) : note;
  if (!unit) throw Error("할 일을 찾을 수 없어요. 목록을 새로 불러와 주세요.");
  const done = !unit.done;
  const steps = note.steps?.map((s) => !stepId || s.id === stepId ? { ...s, done } : s);
  const updated = { ...note, done: steps ? steps.every((s) => s.done) : done, ...(steps ? { steps } : {}) };
  return {
    ...data,
    notes: data.notes.map((n) => n.id === noteId ? updated : n),
    plans: data.plans.map((p) => p.noteId === noteId && (!stepId || p.stepId === stepId) ? { ...p, done } : p),
  };
}

export function saveTask(data: Planner, note: Note): Planner {
  const previous = data.notes.find((n) => n.id === note.id);
  if (previous?.steps && !note.steps) throw Error("할 일 구성이 변경됐어요. 다시 열어서 수정해 주세요.");
  // Existing linked work becomes the first step when a task is split later.
  const splitting = !previous?.steps && !!note.steps;
  const steps = note.steps?.map((s, index) => ({ ...s,
    done: previous?.steps?.find((old) => old.id === s.id)?.done ??
      (splitting && index === 0 && previous ? previous.done : s.done),
  }));
  const updated = { ...note, done: steps ? steps.every((s) => s.done) : previous?.done ?? note.done,
    ...(steps ? { steps } : {}) };
  return {
    ...data,
    notes: [...data.notes.filter((n) => n.id !== note.id), updated],
    plans: data.plans.map((p) => {
      if (p.noteId !== note.id) return p;
      if (!steps) return { ...p, done: updated.done };
      const step = splitting ? steps[0] : steps.find((s) => s.id === p.stepId);
      if (!step) {
        const { noteId: _note, stepId: _step, ...standalone } = p;
        return standalone;
      }
      return { ...p, stepId: step.id, title: step.title, done: step.done };
    }),
  };
}

export function deleteTask(data: Planner, noteId: string): Planner {
  return {
    ...data,
    notes: data.notes.filter((n) => n.id !== noteId),
    plans: data.plans.map((p) => {
      if (p.noteId !== noteId) return p;
      const { noteId: _note, stepId: _step, ...standalone } = p;
      return standalone;
    }),
  };
}
