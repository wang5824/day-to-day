import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpRight, BookOpen, Check, GripVertical, Pencil, Plus } from "lucide-react";
import { dateKey, dateLabel, shiftDay, type Note, type Planner } from "./domain";
import { deadlineLabel, orderedTasks, taskPlan } from "./tasks";

export function TaskBoard({ data, busy, onAdd, onEdit, onSplit, onToggle, onPlan, onReorder }: {
  data: Planner;
  busy: boolean;
  onReorder: (ids: string[]) => Promise<void>;
  onAdd: () => void;
  onEdit: (note: Note) => void;
  onSplit: (note: Note) => void;
  onToggle: (note: Note, stepId?: string) => void;
  onPlan: (note: Note, stepId?: string) => void;
}) {
  const notes = orderedTasks(data).filter((n) => !n.done);
  const completed = data.notes.filter((n) => n.done).sort((a, b) =>
    (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);
  const [targetId, setTargetId] = useState<string | null>(null);
  const moving = useRef(false);
  const locked = busy || saving;
  const orderKey = JSON.stringify(notes.map((n) => n.id));
  useEffect(() => { setDragId(null); setTargetId(null); }, [orderKey, busy]);
  async function move(id: string, target: string) {
    if (locked || moving.current || id === target) return;
    const ids = notes.map((n) => n.id);
    const from = ids.indexOf(id), to = ids.indexOf(target);
    if (from < 0 || to < 0) return;
    ids.splice(from, 1);
    ids.splice(to, 0, id);
    moving.current = true;
    setSaving(true);
    setError("");
    setNotice("");
    try { await onReorder(ids); setNotice("우선순위를 저장했어요."); }
    catch (cause) { setError((cause as Error).message || "순서를 저장하지 못했어요."); }
    finally { moving.current = false; setSaving(false); }
  }
  function planButton(note: Note, stepId?: string) {
    const plan = taskPlan(data, note.id, stepId);
    const done = stepId ? note.steps?.find((s) => s.id === stepId)?.done : note.done;
    if (!plan && done) return null;
    return <button className="text-button task-plan-button" disabled={locked} onClick={() => onPlan(note, stepId)}>
      {plan ? `${dateLabel(plan.date)}에 계획됨 · 수정` : "계획에 담기"}<ArrowUpRight size={14} />
    </button>;
  }
  function renderNote(note: Note, index?: number) { return <article className={`note-row task-row ${note.done ? "done" : ""}`} key={note.id}
      data-task-id={note.id}
      onDragOver={(event) => {
        if (!note.done && dragId && !locked) { event.preventDefault(); setTargetId(note.id); }
      }}
      onDrop={(event) => {
        event.preventDefault();
        if (!note.done && dragId) void move(dragId, note.id);
        setDragId(null); setTargetId(null);
      }}
      data-drop-target={targetId === note.id && dragId !== note.id || undefined}>
      <button className={`check ${note.done ? "checked" : ""}`} disabled={locked}
        aria-pressed={note.done} aria-label={`${note.title} ${note.steps ? "전체 " : ""}${note.done ? "완료 취소" : "완료하기"}`}
        title={note.steps ? "나눈 할 일과 연결된 계획을 모두 함께 변경해요" : "연결된 계획도 함께 변경돼요"}
        onClick={() => onToggle(note)}>{note.done && <Check size={13} />}</button>
      <div className="grow">
        {!note.done && index !== undefined && <div className="task-priority-tools">
          <span className="task-rank" aria-label={`우선순위 ${index + 1}`}>{index + 1}</span>

        </div>}
        {note.done && note.completedAt && <p className="hint task-completed-date">
          {new Date(note.completedAt).toLocaleDateString("ko-KR")} 완료
        </p>}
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
            <button className="text-button" disabled={locked} onClick={() => onSplit(note)}>나눠서 하기</button>
          </div>}
        </div>
          {editing && !note.done && index !== undefined && <div className="order-arrows task-order-controls">
            <button className="order-handle" draggable={!locked} disabled={locked}
              aria-label={`${note.title} 순서 이동`} title="끌어서 이동하거나 위·아래 화살표 키를 누르세요"
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", note.id);
                setDragId(note.id);
              }}
              onDragEnd={() => { setDragId(null); setTargetId(null); }}
              onKeyDown={(event) => {
                if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
                event.preventDefault();
                const target = notes[index + (event.key === "ArrowUp" ? -1 : 1)];
                if (target) void move(note.id, target.id);
              }}><GripVertical size={16} /></button>
            <button className="order-arrow" aria-label={`${note.title} 위로 이동`}
              disabled={locked || index === 0} onClick={() => void move(note.id, notes[index - 1].id)}><ArrowUp size={16} /></button>
            <button className="order-arrow" aria-label={`${note.title} 아래로 이동`}
              disabled={locked || index === notes.length - 1} onClick={() => void move(note.id, notes[index + 1].id)}><ArrowDown size={16} /></button>
          </div>}
        {note.steps && <details className="task-steps" open>
          <summary>{note.steps.filter((s) => s.done).length}/{note.steps.length} 완료 · 나눈 할 일</summary>
          <div className="progress task-progress" role="progressbar" aria-label={`${note.title} 진행률`}
            aria-valuemin={0} aria-valuemax={note.steps.length} aria-valuenow={note.steps.filter((s) => s.done).length}>
            <span style={{ width: `${note.steps.filter((s) => s.done).length / note.steps.length * 100}%` }} />
          </div>
          <p className="hint">나눈 할 일을 모두 끝내면 전체 항목이 자동으로 완료돼요.</p>
          {note.steps.map((step) => <div className="task-step" key={step.id}>
            <button className={`check ${step.done ? "checked" : ""}`} disabled={locked}
              aria-pressed={step.done} aria-label={`${step.title} ${step.done ? "완료 취소" : "완료하기"}`}
              onClick={() => onToggle(note, step.id)}>{step.done && <Check size={13} />}</button>
            <div className="grow"><strong className={step.done ? "task-step-done" : ""}>{step.title}</strong>{planButton(note, step.id)}</div>
          </div>)}
        </details>}
      </div>
      <button className="icon" aria-label={`${note.title} 수정`} onClick={() => onEdit(note)}><Pencil size={16} /></button>
    </article>;
  }

  return <section className="card notes-card">
    <div className="row between">
      <div><div className="eyebrow">TASKS, ONE STEP AT A TIME</div>
        <h2>과제·할 일 <span className="count">{notes.length}</span></h2>
      </div>
      <span className="badge">나만 보기</span>
    </div>
    <p className="hint">마감일을 적어두고, 할 날짜를 정해 계획에 담아 보세요.<br />순번이 작을수록 높은 우선순위예요. 완료하면 아래 완료 목록으로 옮겨져요.</p>
    {(notes.length > 1 || editing) && <div className="order-toolbar">
      <button className="text-button" aria-pressed={editing} disabled={locked} onClick={() => setEditing(!editing)}>
        <GripVertical size={14} />{editing ? "순서 편집 끝내기" : "순서 바꾸기"}
      </button>
      {editing && <p>손잡이를 끌거나 위·아래 버튼으로 우선순위를 바꿔 주세요.</p>}
    </div>}
    <span className="sr-only" role="status">{saving ? "우선순위 저장 중…" : notice}</span>
    {error && <p className="error" role="alert">{error}</p>}
    {!notes.length && <div className="empty">
      <BookOpen size={34} /><h3>{completed.length ? "할 일을 모두 완료했어요!" : "해야 할 일을 여기에 모아 보세요."}</h3>
      <p>해야 할 일과 마감일을 적어두면<br />하루 계획을 짤 때 쉽게 가져올 수 있어요.</p>
      <button className="primary" onClick={onAdd}><Plus size={16} />과제·할 일 추가</button>
    </div>}
    <div className="active-tasks">{notes.map((note, index) => renderNote(note, index))}</div>
    <details className="completed-tasks">
      <summary>완료한 할 일 <span className="count">{completed.length}</span></summary>
      <p className="hint">완료 후 14일 동안 보관한 뒤 자동 삭제해요. 체크를 해제하면 다시 할 일로 돌아가요.</p>
      {completed.length ? completed.map((note) => renderNote(note)) : <p className="empty-text">아직 완료한 할 일이 없어요.</p>}
    </details>
  </section>;
}
