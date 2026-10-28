import { ArrowUpRight, BookOpen, Check, Pencil, Plus } from "lucide-react";
import { dateKey, dateLabel, shiftDay, type Note, type Planner } from "./domain";
import { deadlineLabel, taskPlan } from "./tasks";

export function TaskBoard({ data, busy, onAdd, onEdit, onSplit, onToggle, onPlan }: {
  data: Planner;
  busy: boolean;
  onAdd: () => void;
  onEdit: (note: Note) => void;
  onSplit: (note: Note) => void;
  onToggle: (note: Note, stepId?: string) => void;
  onPlan: (note: Note, stepId?: string) => void;
}) {
  const notes = data.notes.slice().sort((a, b) => Number(a.done) - Number(b.done) ||
    (a.deadline || "9999").localeCompare(b.deadline || "9999") || b.createdAt.localeCompare(a.createdAt));
  function planButton(note: Note, stepId?: string) {
    const plan = taskPlan(data, note.id, stepId);
    const done = stepId ? note.steps?.find((s) => s.id === stepId)?.done : note.done;
    if (!plan && done) return null;
    return <button className="text-button task-plan-button" disabled={busy} onClick={() => onPlan(note, stepId)}>
      {plan ? `${dateLabel(plan.date)}에 계획됨 · 수정` : "계획에 담기"}<ArrowUpRight size={14} />
    </button>;
  }
  return <section className="card notes-card">
    <div className="row between">
      <div><div className="eyebrow">TASKS, ONE STEP AT A TIME</div>
        <h2>과제·할 일 <span className="count">{notes.filter((n) => !n.done).length}</span></h2>
      </div>
      <span className="badge">나만 보기</span>
    </div>
    <p className="hint">마감일을 적어두고, 할 날짜를 정해 계획에 담아 보세요.<br />여러 날 필요한 일은 나눠서 할 수 있어요.</p>
    {!notes.length && <div className="empty">
      <BookOpen size={34} /><h3>해야 할 일을 여기에 모아 보세요.</h3>
      <p>해야 할 일과 마감일을 적어두면<br />하루 계획을 짤 때 쉽게 가져올 수 있어요.</p>
      <button className="primary" onClick={onAdd}><Plus size={16} />과제·할 일 추가</button>
    </div>}
    {notes.map((note) => <article className={`note-row task-row ${note.done ? "done" : ""}`} key={note.id}>
      <button className={`check ${note.done ? "checked" : ""}`} disabled={busy}
        aria-pressed={note.done} aria-label={`${note.title} ${note.steps ? "전체 " : ""}${note.done ? "완료 취소" : "완료하기"}`}
        title={note.steps ? "나눈 할 일과 연결된 계획을 모두 함께 변경해요" : "연결된 계획도 함께 변경돼요"}
        onClick={() => onToggle(note)}>{note.done && <Check size={13} />}</button>
      <div className="grow">
        <div className="task-overview">
          <div className="task-description">
            <button className="note-title" onClick={() => onEdit(note)}>{note.title}</button>
            <div className="deadline task-deadline">
              {note.deadline && <span>{dateLabel(note.deadline)} 마감</span>}
              <span className={`deadline-badge ${note.done ? "complete" : !note.deadline ? "undated" :
                note.deadline < dateKey() ? "overdue" : note.deadline <= shiftDay(dateKey(), 3) ? "soon" : ""}`}>
                {note.done ? "완료" : deadlineLabel(note.deadline)}
              </span>
            </div>
            {note.body && <p className="note-body">{note.body}</p>}
          </div>
          {!note.steps && <div className="task-actions">
            {planButton(note)}
            <button className="text-button" disabled={busy} onClick={() => onSplit(note)}>나눠서 하기</button>
          </div>}
        </div>
        {note.steps && <details className="task-steps" open>
          <summary>{note.steps.filter((s) => s.done).length}/{note.steps.length} 완료 · 나눈 할 일</summary>
          <div className="progress task-progress" role="progressbar" aria-label={`${note.title} 진행률`}
            aria-valuemin={0} aria-valuemax={note.steps.length} aria-valuenow={note.steps.filter((s) => s.done).length}>
            <span style={{ width: `${note.steps.filter((s) => s.done).length / note.steps.length * 100}%` }} />
          </div>
          <p className="hint">나눈 할 일을 모두 끝내면 전체 항목이 자동으로 완료돼요.</p>
          {note.steps.map((step) => <div className="task-step" key={step.id}>
            <button className={`check ${step.done ? "checked" : ""}`} disabled={busy}
              aria-pressed={step.done} aria-label={`${step.title} ${step.done ? "완료 취소" : "완료하기"}`}
              onClick={() => onToggle(note, step.id)}>{step.done && <Check size={13} />}</button>
            <div className="grow"><strong className={step.done ? "task-step-done" : ""}>{step.title}</strong>{planButton(note, step.id)}</div>
          </div>)}
        </details>}
      </div>
      <button className="icon" aria-label={`${note.title} 수정`} onClick={() => onEdit(note)}><Pencil size={16} /></button>
    </article>)}
  </section>;
}
