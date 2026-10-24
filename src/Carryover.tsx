import { useState } from "react";
import { ArrowRight, CalendarClock, RotateCcw, X } from "lucide-react";
import { Modal } from "./Forms";
import { categoryFor, dateKey, dateLabel, type Plan, type Planner } from "./domain";
import {
  movePlansToToday,
  planOriginLabel,
  undoCarryover,
  unfinishedPlans,
  type CarryoverReceipt,
} from "./carryoverPlans";

export function PlanOrigin({ plan }: { plan: Plan }) {
  const label = planOriginLabel(plan);
  if (!label) return null;
  return (
    <span
      className="plan-origin"
      title={`처음 계획했던 날짜: ${plan.originalDate!.replaceAll("-", ".")}`}
    >
      {label}
    </span>
  );
}

export function Carryover({
  data,
  busy,
  commit,
  onMoved,
  visible,
}: {
  data: Planner;
  busy: boolean;
  commit: (change: (data: Planner) => Planner) => Promise<void>;
  onMoved: (today: string) => void;
  visible: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [includeOlder, setIncludeOlder] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [keepTimes, setKeepTimes] = useState(false);
  const [receipt, setReceipt] = useState<CarryoverReceipt | null>(null);
  const [formError, setFormError] = useState("");
  const [undoError, setUndoError] = useState("");
  const today = dateKey();
  const all = unfinishedPlans(data, today, true);
  const shown = includeOlder ? all : unfinishedPlans(data, today);
  const checked = shown
    .filter((plan) => selected.includes(plan.id))
    .map((plan) => plan.id);
  const allChecked = shown.length > 0 && checked.length === shown.length;

  async function move() {
    setFormError("");
    const target = dateKey();
    let saved: CarryoverReceipt | undefined;
    try {
      await commit((latest) => {
        const next = movePlansToToday(latest, checked, target, keepTimes);
        saved = next.receipt;
        return next.data;
      });
      setReceipt(saved!);
      setUndoError("");
      setOpen(false);
      onMoved(target);
    } catch (error) {
      setFormError((error as Error).message);
    }
  }

  async function undo() {
    if (!receipt) return;
    setUndoError("");
    try {
      await commit((latest) => undoCarryover(latest, receipt));
      setReceipt(null);
    } catch (error) {
      setUndoError((error as Error).message);
    }
  }

  if (!all.length && !receipt && !open) return null;
  return (
    <section className="carryover-section" hidden={!visible} aria-label="남겨둔 계획">
      {all.length > 0 && (
        <div className="carryover-banner">
          <CalendarClock size={22} aria-hidden="true" />
          <div className="grow">
            <strong>남겨둔 계획 {all.length}개</strong>
            <p>오늘 다시 시작할 일을 골라 보세요.</p>
          </div>
          <button className="outline" disabled={busy} onClick={() => {
            setSelected([]);
            setIncludeOlder(false);
            setKeepTimes(false);
            setFormError("");
            setOpen(true);
          }}>
            살펴보기 <ArrowRight size={15} />
          </button>
        </div>
      )}
      {receipt && (
        <div className="carryover-result">
          <div className="grow" role="status">
            <strong>{receipt.changes.length}개 계획을 오늘로 옮겼어요.</strong>
            <p>새로고침 전까지 마지막 이동을 되돌릴 수 있어요.</p>
          </div>
          <button className="outline" disabled={busy} onClick={() => void undo()}>
            <RotateCcw size={15} /> 되돌리기
          </button>
          <button className="icon" aria-label="이동 안내 닫기" disabled={busy} onClick={() => {
            setReceipt(null);
            setUndoError("");
          }}><X size={16} /></button>
          {undoError && <p className="error carryover-error" role="alert">{undoError}</p>}
        </div>
      )}
      {open && (
        <Modal title="남겨둔 계획 가져오기" onClose={() => setOpen(false)} busy={busy}>
          <p className="hint carryover-description">
            {dateLabel(today)}로 옮길 계획을 골라 주세요. 원래 날짜에서는 빠지고,
            그날의 계획 수와 달성률도 바뀌어요. 반복 루틴은 가져오지 않아요.
          </p>
          <div className="carryover-toolbar">
            <label className="carryover-select-all">
              <input type="checkbox" checked={allChecked} disabled={busy || !shown.length}
                ref={(input) => { if (input) input.indeterminate = checked.length > 0 && !allChecked; }}
                onChange={() => setSelected(allChecked ? [] : shown.map((plan) => plan.id))} />
              전체 선택
            </label>
            <span>{includeOlder ? "이전 전체" : "최근 7일"} · {shown.length}개</span>
          </div>
          <ul className="carryover-list">
            {shown.map((plan) => {
              const category = categoryFor(data, plan.categoryId);
              return (
                <li key={plan.id}>
                  <label className={`carryover-option ${checked.includes(plan.id) ? "selected" : ""}`}>
                    <input type="checkbox" checked={checked.includes(plan.id)} disabled={busy}
                      onChange={(e) => setSelected(e.target.checked
                        ? [...selected, plan.id]
                        : selected.filter((id) => id !== plan.id))} />
                    <span className="grow">
                      <strong>{plan.title}</strong>
                      <small>{dateLabel(plan.date)} · {category.name}</small>
                      {plan.start && <small>{plan.start}–{plan.end}</small>}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          {!shown.length && <p className="hint">{all.length ? "최근 7일에는 남겨둔 계획이 없어요. 더 이전의 계획을 확인해 보세요." : "가져올 미완료 계획이 없어요."}</p>}
          {!includeOlder && all.length > shown.length && (
            <button className="outline full" disabled={busy} onClick={() => setIncludeOlder(true)}>
              더 이전의 계획 {all.length - shown.length}개 보기
            </button>
          )}
          <label className="carryover-time-option">
            <input type="checkbox" checked={keepTimes} disabled={busy}
              onChange={(e) => setKeepTimes(e.target.checked)} />
            기존 시간 유지
          </label>
          <p className="hint carryover-description">
            {keepTimes ? "오늘의 다른 일정과 시간이 겹칠 수 있어요." : "기본은 시간 미지정이에요. 가져온 뒤 오늘에 맞게 시간을 정해 주세요."}
          </p>
          {formError && <p className="error" role="alert">{formError}</p>}
          <div className="carryover-actions">
            <button className="outline" disabled={busy} onClick={() => setOpen(false)}>취소</button>
            <button className="primary" disabled={busy || !checked.length} onClick={() => void move()}>
              {busy ? "저장 중…" : `선택한 ${checked.length}개를 오늘로 옮기기`}
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
