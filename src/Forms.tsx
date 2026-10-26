import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type FormEvent,
  type RefObject,
} from "react";
import { X, Plus, Trash2 } from "lucide-react";
import {
  COLORS,
  uid,
  validDate,
  dateLabel,
  validateTime,
  routineLabel,
  type Planner,
  type Plan,
  type Routine,
  type Note,
  type Category,
  type TaskStep,
} from "./domain";
import { taskPlan, deadlineLabel } from "./tasks";

export function Modal({
  title,
  eyebrow,
  onClose,
  children,
  busy = false,
  className = "",
  role = "dialog",
  describedBy,
  initialFocusRef,
}: {
  title: string;
  eyebrow?: string;
  onClose: () => void;
  children: ReactNode;
  busy?: boolean;
  className?: string;
  role?: "dialog" | "alertdialog";
  describedBy?: string;
  initialFocusRef?: RefObject<HTMLButtonElement | null>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    initialFocusRef?.current?.focus();
    return () => dialog?.close();
  }, [initialFocusRef]);
  return (
    <dialog
      ref={ref}
      className={`modal ${className}`.trim()}
      role={role}
      aria-labelledby={titleId}
      aria-describedby={describedBy}
      aria-busy={busy}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current && !busy) onClose();
      }}
    >
      <div className="modal-content">
        <button
          className="icon close"
          aria-label="닫기"
          onClick={onClose}
          disabled={busy}
        >
          <X size={20} />
        </button>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h2 id={titleId}>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}
export function TimeFields({
  timed,
  setTimed,
  start,
  setStart,
  end,
  setEnd,
}: {
  timed: boolean;
  setTimed: (b: boolean) => void;
  start: string;
  setStart: (s: string) => void;
  end: string;
  setEnd: (s: string) => void;
}) {
  return (
    <>
      <label className="switch-row">
        <span>
          <strong>시작·종료 시간 설정</strong>
          <small>
            {timed
              ? "정해진 시간에 계획하기"
              : "시간 미정 · 시간 없이 가볍게 계획하기"}
          </small>
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={timed}
          onChange={(e) => setTimed(e.target.checked)}
        />
      </label>
      {timed && (
        <div className="form-row">
          <label>
            시작 시간
            <input
              type="time"
              required
              value={start}
              onInput={(e) => setStart(e.currentTarget.value)}
            />
          </label>
          <span>—</span>
          <label>
            종료 시간
            <input
              type="time"
              required
              value={end}
              onInput={(e) => setEnd(e.currentTarget.value)}
            />
          </label>
        </div>
      )}
    </>
  );
}
export type PlanSeed = Partial<Plan> & {
  routine?: Routine;
  isRoutine?: boolean;
};
export function PlanForm({
  data,
  seed,
  onOpenPlan,
  onSave,
  onDelete,
  onClose,
  busy,
}: {
  data: Planner;
  seed: PlanSeed;
  onOpenPlan: (plan: Plan) => void;
  onSave: (plan: Plan | Routine, isRoutine: boolean) => Promise<void>;
  onDelete?: () => Promise<void>;
  onClose: () => void;
  busy: boolean;
}) {
  const r = seed.routine,
    recurring = !!seed.isRoutine || !!r,
    editing = !!seed.id || !!r;
  const [title, setTitle] = useState(r?.title || seed.title || ""),
    [categoryId, setCategory] = useState(
      r?.categoryId ?? seed.categoryId ?? data.categories[0]?.id ?? "",
    );
  const [date, setDate] = useState(r?.startDate || seed.date || ""),
    [timed, setTimed] = useState(!!(r?.start || seed.start));
  const [start, setStart] = useState(r?.start || seed.start || "09:00"),
    [end, setEnd] = useState(r?.end || seed.end || "10:00");
  const [frequency, setFrequency] = useState<Routine["frequency"]>(
      r?.frequency || "daily",
    ),
    [weekdays, setWeekdays] = useState(r?.weekdays || [0, 1, 2, 3, 4, 5, 6]),
    [error, setError] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const deletePending = useRef(false);
  const restoreDeleteFocus = useRef(false);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);
  const cancelDeleteRef = useRef<HTMLButtonElement>(null);
  const deleteDescriptionId = useId();
  useEffect(() => {
    if (confirmingDelete && !deleting) cancelDeleteRef.current?.focus();
    if (!confirmingDelete && restoreDeleteFocus.current) {
      deleteButtonRef.current?.focus();
      restoreDeleteFocus.current = false;
    }
  }, [confirmingDelete, deleting]);
  function cancelDelete() {
    if (busy || deletePending.current) return;
    restoreDeleteFocus.current = true;
    setConfirmingDelete(false);
    setError("");
  }
  async function deletePlan() {
    if (!onDelete || busy || deletePending.current) return;
    deletePending.current = true;
    setDeleting(true);
    setError("");
    try {
      await onDelete();
      onClose();
    } catch (e) {
      setError(
        e instanceof Error && e.message
          ? e.message
          : "삭제하지 못했어요. 잠시 후 다시 시도해 주세요.",
      );
    } finally {
      deletePending.current = false;
      setDeleting(false);
    }
  }
  const [link, setLink] = useState({ noteId: seed.noteId, stepId: seed.stepId });
  const linkedNote = data.notes.find((n) => n.id === link.noteId);
  const availableNotes = data.notes.filter((n) => !n.done).slice().sort((a, b) =>
    (a.deadline || "9999").localeCompare(b.deadline || "9999"));
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || confirmingDelete || deletePending.current) return;
    setError("");
    if (
      !title.trim() ||
      !validDate(date) ||
      !validateTime(timed ? start : "", timed ? end : "")
    ) {
      setError(
        "제목·날짜를 확인하고, 종료 시간을 시작 시간보다 늦게 설정해 주세요.",
      );
      return;
    }
    if (recurring && !weekdays.length) {
      setError("반복할 요일을 하나 이상 선택해 주세요.");
      return;
    }
    const common = {
      id: r?.id || seed.id || uid(),
      title: title.trim(),
      categoryId,
      start: timed ? start : "",
      end: timed ? end : "",
    };
    try {
      await onSave(
        recurring
          ? { ...common, startDate: date, frequency, weekdays }
          : {
              ...common,
              date,
              done: seed.done || false,
              ...(link.noteId ? link : {}),
              ...(seed.originalDate ? { originalDate: seed.originalDate } : {}),
            },
        recurring,
      );
      onClose();
    } catch (e) {
      setError(
        (e as Error).message ||
          "저장하지 못했어요. 최신 기록을 불러온 뒤 다시 시도해 주세요.",
      );
    }
  }
  return (
    <>
    <Modal
      title={
        recurring
          ? editing
            ? "루틴 수정"
            : "새로운 루틴"
          : editing
            ? "계획 수정"
            : "새로운 계획"
      }
      eyebrow={recurring ? "LITTLE HABITS, EVERY DAY" : "MAKE A LITTLE PLAN"}
      className={recurring ? "routine-form-modal" : "plan-form-modal"}
      onClose={onClose}
      busy={busy || deleting || confirmingDelete}
    >
      <form onSubmit={submit}>
        {!recurring && !editing && (
          <section className="task-picker">
            <button type="button" className="outline full" aria-expanded={pickerOpen}
              onClick={() => setPickerOpen(!pickerOpen)}>과제·할 일에서 가져오기</button>
            {pickerOpen && <div className="task-picker-list">
              {!availableNotes.length && <p className="hint">진행 중인 항목이 없어요. ‘과제·할 일’에서 먼저 등록해 주세요.</p>}
              {availableNotes.map((n) => (
                <div key={n.id} className="task-picker-group">
                  <strong>{n.title}</strong>
                  <small>{n.deadline ? `${dateLabel(n.deadline)} 마감 · ${deadlineLabel(n.deadline)}` : "마감일 없음"}</small>
                  {(n.steps ?? [{ id: undefined, title: n.title, done: n.done }]).filter((s) => !s.done).map((s) => {
                    const existing = taskPlan(data, n.id, s.id);
                    return <button type="button" className="task-picker-option" key={s.id ?? n.id}
                      disabled={busy} onClick={() => {
                        if (existing) { onOpenPlan(existing); return; }
                        setLink({ noteId: n.id, stepId: s.id });
                        setTitle(s.title);
                        setPickerOpen(false);
                      }}>
                      <span>{s.title}</span>
                      <small>{existing ? `${dateLabel(existing.date)}에 계획됨 · 수정` : "선택"}</small>
                    </button>;
                  })}
                </div>
              ))}
            </div>}
          </section>
        )}
        {linkedNote && <div className="task-link-info">
          <strong>연결된 과제·할 일 · {linkedNote.title}</strong>
          <span>{linkedNote.deadline ? `${dateLabel(linkedNote.deadline)} 마감 · ${deadlineLabel(linkedNote.deadline)}` : "마감일 없음"}</span>
          <small>{linkedNote.steps ? "이 할 일을 완료하면 전체 진행률에 반영돼요." : "계획을 완료하면 연결된 항목도 함께 완료돼요."}</small>
          {!editing && <button type="button" className="text-button" onClick={() => setLink({ noteId: undefined, stepId: undefined })}>연결 해제</button>}
        </div>}

        <label>
          {recurring ? "어떤 할 일을 반복할까요?" : "무엇을 할까요?"}
          <input
            autoFocus
            required
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="예: 전자회로 3장 연습문제 풀기"
          />
        </label>
        <label className="plan-category-field">
          카테고리
          <select
            value={categoryId}
            onChange={(e) => setCategory(e.target.value)}
          >
            {data.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value="">미분류</option>
          </select>
        </label>
        {recurring && (
          <label>
            반복 주기
            <select
              value={frequency}
              onChange={(e) =>
                setFrequency(e.target.value as Routine["frequency"])
              }
            >
              <option value="daily">매일</option>
              <option value="weekly">매주</option>
              <option value="monthly">매월</option>
              <option value="yearly">매년</option>
            </select>
          </label>
        )}
        <label className="plan-date-field">
          {recurring ? "반복 시작일" : "날짜"}
          <input
            type="date"
            required
            value={date}
            onInput={(e) => setDate(e.currentTarget.value)}
          />
        </label>
        {recurring && (frequency === "daily" || frequency === "weekly") && (
          <fieldset>
            <legend>반복할 요일</legend>
            <div className="weekday-picker">
              {[1, 2, 3, 4, 5, 6, 0].map((n) => (
                <label
                  key={n}
                  className={weekdays.includes(n) ? "checked" : ""}
                >
                  <input
                    type="checkbox"
                    checked={weekdays.includes(n)}
                    onChange={() =>
                      setWeekdays((v) =>
                        v.includes(n) ? v.filter((x) => x !== n) : [...v, n],
                      )
                    }
                  />
                  {"일월화수목금토"[n]}
                </label>
              ))}
            </div>
            <div className="row">
              <button
                type="button"
                className="text-button"
                onClick={() => setWeekdays([0, 1, 2, 3, 4, 5, 6])}
              >
                매일
              </button>
              <button
                type="button"
                className="text-button"
                onClick={() => setWeekdays([1, 2, 3, 4, 5])}
              >
                월~금
              </button>
              <button
                type="button"
                className="text-button"
                onClick={() => setWeekdays([6, 0])}
              >
                토·일
              </button>
            </div>
          </fieldset>
        )}
        {recurring && validDate(date) && (
          <p className="hint">
            {routineLabel({
              id: "",
              title,
              categoryId,
              start,
              end,
              startDate: date,
              frequency,
              weekdays,
            })}
          </p>
        )}
        <TimeFields {...{ timed, setTimed, start, setStart, end, setEnd }} />
        <p className="hint">
          {recurring
            ? "반복되는 날짜의 플랜과 캘린더에 나타나요. 완료 체크는 날짜별로 따로 기록돼요."
            : "저장하면 플랜·캘린더·할 일에 함께 반영돼요."}
          {r && " 루틴 수정은 이 루틴의 모든 날짜에 적용돼요."}
        </p>
        {error && !confirmingDelete && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="modal-actions">
          {onDelete && (
            <button
              type="button"
              ref={deleteButtonRef}
              className="danger"
              disabled={busy || deleting || confirmingDelete}
              aria-haspopup="dialog"
              onClick={() => {
                setError("");
                setConfirmingDelete(true);
              }}
            >
              <Trash2 size={16} />
              삭제
            </button>
          )}
          <button className="primary" disabled={busy || deleting || confirmingDelete}>
            {busy && !deleting
              ? "저장 중…"
              : editing
                ? "변경 저장"
                : recurring
                  ? "루틴 추가"
                  : "계획 추가"}
          </button>
        </div>
      </form>
    </Modal>
    {confirmingDelete && (
      <Modal
        title={recurring ? "이 루틴을 삭제할까요?" : "이 일정을 삭제할까요?"}
        className="delete-confirmation-modal"
        role="alertdialog"
        describedBy={deleteDescriptionId}
        initialFocusRef={cancelDeleteRef}
        onClose={cancelDelete}
        busy={busy || deleting}
      >
        <p className="hint" id={deleteDescriptionId}>
          {recurring
            ? "이 루틴과 날짜별 완료 기록이 함께 삭제돼요. 삭제 후에는 되돌릴 수 없어요."
            : "삭제한 일정은 되돌릴 수 없어요."}
        </p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="delete-confirmation-actions">
          <button ref={cancelDeleteRef} type="button" className="outline" disabled={busy || deleting} onClick={cancelDelete}>
            취소
          </button>
          <button type="button" className="danger" disabled={busy || deleting} onClick={() => void deletePlan()}>
            <Trash2 size={16} />
            {deleting ? "삭제 중…" : "삭제"}
          </button>
        </div>
      </Modal>
    )}
    </>
  );
}
export function NoteForm({
  note,
  data,
  initialSplit = false,
  onClose,
  onSave,
  onDelete,
  busy,
}: {
  note?: Note;
  data: Planner;
  initialSplit?: boolean;
  onClose: () => void;
  onSave: (n: Note) => Promise<void>;
  onDelete?: () => Promise<void>;
  busy: boolean;
}) {
  const existingPlan = note ? taskPlan(data, note.id) : undefined;
  const [steps, setSteps] = useState<TaskStep[] | undefined>(() => note?.steps?.map((s) => ({ ...s })) ??
    (initialSplit ? [
      { id: uid(), title: existingPlan?.title || note?.title || "", done: note?.done || false },
      { id: uid(), title: "", done: false },
    ] : undefined));
  const [title, setTitle] = useState(note?.title || ""),
    [deadline, setDeadline] = useState(note?.deadline || ""),
    [body, setBody] = useState(note?.body || ""),
    [error, setError] = useState("");
  return (
    <Modal
      title={note ? "과제·할 일 수정" : "과제·할 일 추가"}
      eyebrow="TASKS, ONE STEP AT A TIME"
      onClose={onClose}
      busy={busy}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            if (!title.trim() || (deadline && !validDate(deadline)) || steps?.some((s) => !s.title.trim()))
              throw Error("제목과 마감일, 나눈 할 일의 제목을 확인해 주세요.");
            await onSave({
              id: note?.id || uid(),
              title: title.trim(),
              deadline,
              body,
              done: note?.done || false,
              createdAt: note?.createdAt || new Date().toISOString(),
              ...(steps ? { steps: steps.map((s) => ({ ...s, title: s.title.trim() })) } : {}),
            });
            onClose();
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      >
        <label>
          어떤 과제·할 일인가요?
          <input
            required
            maxLength={200}
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="예: 보고서 제출, 여행 준비, 방 정리"
          />
        </label>
        <label>
          마감일 <small>선택</small>
          <input
            type="date"
            value={deadline}
            onInput={(e) => setDeadline(e.currentTarget.value)}
          />
        </label>
        <label>
          덧붙일 메모 <small>선택</small>
          <textarea
            maxLength={15000}
            rows={5}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="제출 방법, 챙길 내용, 준비할 것…"
          />
        </label>
        <section className="task-split-editor">
          {steps ? <>
            <strong>나눠서 할 일</strong>
            <p className="hint">각각 다른 날짜에 계획할 수 있어요. 모두 완료하면 전체 항목이 완료돼요.</p>
            {steps.map((step, index) => (
              <div className="task-step-field" key={step.id}>
                <label>할 일 {index + 1}{step.done ? " · 완료" : ""}
                  <input required maxLength={200} value={step.title}
                    onChange={(e) => setSteps(steps.map((s) => s.id === step.id ? { ...s, title: e.target.value } : s))}
                    placeholder="예: 자료 조사, 초안 작성, 최종 제출" />
                </label>
                <button type="button" className="icon" aria-label={`할 일 ${index + 1} 삭제`}
                  disabled={steps.length === 1 || busy} onClick={() => setSteps(steps.filter((s) => s.id !== step.id))}><X size={16} /></button>
              </div>
            ))}
            <button type="button" className="outline full" disabled={steps.length >= 100 || busy}
              onClick={() => setSteps([...steps, { id: uid(), title: "", done: false }])}><Plus size={14} />할 일 더 나누기</button>
            <p className="hint">기존 계획은 첫 할 일로 이어져요. 나눈 할 일을 삭제해도 이미 만든 하루 계획은 남아요.</p>
            {!note?.steps && <button type="button" className="text-button" onClick={() => setSteps(undefined)}>나누기 취소</button>}
          </> : <>
            <button type="button" className="outline full" onClick={() => setSteps([
              { id: uid(), title: existingPlan?.title || title, done: note?.done || false },
              { id: uid(), title: "", done: false },
            ])}>나눠서 하기</button>
            <p className="hint">여러 날 필요한 일이라면 작은 할 일로 나눠 보세요.</p>
          </>}
        </section>
        <p className="hint">마감일과 실제 작업 날짜는 별개예요. 저장 후 ‘계획에 담기’로 날짜를 정할 수 있어요.</p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="modal-actions">
          {onDelete && (
            <button
              className="danger"
              type="button"
              disabled={busy}
              onClick={() => {
                if (confirm("이 과제·할 일을 삭제할까요? 연결된 하루 계획은 그대로 남아요."))
                  void onDelete()
                    .then(onClose)
                    .catch((e) => setError(e.message));
              }}
            >
              삭제
            </button>
          )}
          <button className="primary" disabled={busy}>
            {busy ? "저장 중…" : "과제·할 일 저장"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
export function CategoryForm({
  categories,
  onClose,
  onSave,
  busy,
}: {
  categories: Category[];
  onClose: () => void;
  onSave: (c: Category[]) => Promise<void>;
  busy: boolean;
}) {
  const [list, setList] = useState(categories.map((c) => ({ ...c }))),
    [selected, setSelected] = useState(categories[0]?.id || ""),
    [error, setError] = useState("");
  const active = list.find((c) => c.id === selected);
  return (
    <Modal
      title={`나만의 카테고리 ${list.length}개`}
      eyebrow="YOUR OWN CATEGORIES"
      onClose={onClose}
      busy={busy}
    >
      <p className="hint">
        항목 옆 동그라미를 누르고 색을 골라 보세요. 삭제한 카테고리의 계획은 미분류에
        남아 있어요.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await onSave(list.map((c) => ({ ...c, name: c.name.trim() })));
            onClose();
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      >
        <div className="category-list">
          {list.map((c) => (
            <div className="category-edit-row" key={c.id}>
              <button
                type="button"
                className={`swatch ${c.id === selected ? "selected" : ""}`}
                style={{ background: c.color }}
                aria-label={`${c.name} 색상 선택`}
                onClick={() => setSelected(c.id)}
              />
              <input
                aria-label="카테고리 이름"
                required
                maxLength={40}
                value={c.name}
                onChange={(e) =>
                  setList((v) =>
                    v.map((x) =>
                      x.id === c.id ? { ...x, name: e.target.value } : x,
                    ),
                  )
                }
              />
              <button
                type="button"
                className="icon"
                aria-label={`${c.name} 삭제`}
                onClick={() => setList((v) => v.filter((x) => x.id !== c.id))}
              >
                <X size={16} />
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          className="outline full"
          disabled={list.length >= 40}
          onClick={() => {
            const id = uid();
            setList((v) => [
              ...v,
              {
                id,
                name: "새 카테고리",
                color: COLORS[v.length % COLORS.length],
              },
            ]);
            setSelected(id);
          }}
        >
          <Plus size={16} />
          카테고리 추가 <small>{list.length} / 40</small>
        </button>
        {active && (
          <div className="palette">
            <strong>{active.name}</strong>
            <div className="row wrap">
              {COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={`swatch ${active.color === color ? "selected" : ""}`}
                  aria-label={`색상 ${color}`}
                  style={{ background: color }}
                  onClick={() =>
                    setList((v) =>
                      v.map((x) => (x.id === selected ? { ...x, color } : x)),
                    )
                  }
                />
              ))}
              <input
                aria-label="직접 색상 선택"
                type="color"
                value={active.color}
                onChange={(e) =>
                  setList((v) =>
                    v.map((x) =>
                      x.id === selected ? { ...x, color: e.target.value } : x,
                    ),
                  )
                }
              />
            </div>
          </div>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className="outline" onClick={onClose}>
            취소
          </button>
          <button className="primary" disabled={busy}>
            변경 저장
          </button>
        </div>
      </form>
    </Modal>
  );
}
