import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import { ArrowDown, ArrowUp, Check, GripVertical, Repeat2 } from "lucide-react";
import { categoryFor, type DayItem, type Planner } from "./domain";
import { PlanOrigin } from "./Carryover";

type Drag = { id: string; target: string; startY: number; y: number; moved: boolean };

export function SortablePlans({ items, data, busy, variant, onEdit, onToggle, onReorder }: {
  items: DayItem[];
  data: Planner;
  busy: boolean;
  variant: "agenda" | "sidebar";
  onEdit: (item: DayItem) => void;
  onToggle: (item: DayItem) => void;
  onReorder: (ids: string[]) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [hideCompleted, setHideCompleted] = useState(false);
  const listId = useId();
  const completedCount = items.filter((item) => item.done).length;
  const collapsed = hideCompleted && !editing;
  const visibleItems = collapsed ? items.filter((item) => !item.done) : items;
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [dragView, setDragView] = useState<{ id: string; target: string } | null>(null);
  const drag = useRef<Drag | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const focusAfterSave = useRef<string | null>(null);
  const locked = busy || saving;
  const orderKey = JSON.stringify(items.map((item) => item.id));

  function cancelDrag() {
    drag.current = null;
    setDragView(null);
  }
  useEffect(cancelDrag, [orderKey, busy]);
  useEffect(() => {
    if (saving || !focusAfterSave.current || !list.current) return;
    const id = focusAfterSave.current;
    focusAfterSave.current = null;
    if (document.activeElement !== document.body && !list.current.contains(document.activeElement)) return;
    const row = [...list.current.querySelectorAll<HTMLElement>("[data-plan-id]")]
      .find((element) => element.dataset.planId === id);
    row?.querySelector<HTMLButtonElement>(".order-handle")?.focus();
  }, [saving]);

  function updateTarget() {
    const state = drag.current;
    if (!state || !list.current || !state.moved) return;
    let closest = state.id;
    let distance = Infinity;
    for (const row of list.current.querySelectorAll<HTMLElement>("[data-plan-id]")) {
      const rect = row.getBoundingClientRect();
      const next = Math.abs(state.y - (rect.top + rect.height / 2));
      if (next < distance) {
        distance = next;
        closest = row.dataset.planId!;
      }
    }
    state.target = closest;
    setDragView((current) => current?.id === state.id && current.target === closest
      ? current : { id: state.id, target: closest });
  }

  useEffect(() => {
    if (!dragView) return;
    let frame: number;
    const scroll = () => {
      const state = drag.current;
      if (!state) return;
      if (state.moved) {
        const delta = state.y < 64 ? -10 : state.y > window.innerHeight - 64 ? 10 : 0;
        if (delta) {
          window.scrollBy(0, delta);
          updateTarget();
        }
      }
      frame = requestAnimationFrame(scroll);
    };
    frame = requestAnimationFrame(scroll);
    return () => cancelAnimationFrame(frame);
  }, [!!dragView]);

  async function move(id: string, target: string) {
    if (locked || id === target) return;
    const ids = items.map((item) => item.id);
    const from = ids.indexOf(id), to = ids.indexOf(target);
    if (from < 0 || to < 0) return;
    ids.splice(from, 1);
    ids.splice(to, 0, id);
    focusAfterSave.current = id;
    setSaving(true);
    setNotice("");
    setError("");
    try {
      await onReorder(ids);
      setNotice("순서를 저장했어요.");
    } catch (cause) {
      setError((cause as Error).message || "순서를 저장하지 못했어요. 다시 시도해 주세요.");
    } finally {
      setSaving(false);
    }
  }

  function startDrag(event: PointerEvent<HTMLButtonElement>, id: string) {
    if (locked || items.length < 2 || event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    event.currentTarget.focus();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id, target: id, startY: event.clientY, y: event.clientY, moved: false };
    setDragView({ id, target: id });
  }

  return (
    <div className={`sortable-plans ${editing ? "editing-order" : ""}`}>
      {(items.length > 1 || editing || completedCount > 0) && (
        <div className="order-toolbar">
          <div className="plan-list-actions">
            {completedCount > 0 && !editing && (
              <button className="text-button" aria-expanded={!collapsed} aria-controls={listId}
                disabled={locked} onClick={() => setHideCompleted(!hideCompleted)}>
                {collapsed ? `완료한 계획 ${completedCount}개 보기` : "완료한 계획 숨기기"}
              </button>
            )}
            {(items.length > 1 || editing) && (
              <button className="text-button" aria-pressed={editing} disabled={locked}
                onClick={() => { cancelDrag(); setEditing(!editing); setNotice(""); setError(""); }}>
                <GripVertical size={14} />{editing ? "순서 편집 끝내기" : "순서 바꾸기"}
              </button>
            )}
          </div>
          {editing && <p>완료한 계획도 함께 표시돼요. 손잡이를 끌거나 화살표로 옮겨 주세요.</p>}
        </div>
      )}
      {collapsed && items.length > 0 && !visibleItems.length && (
        <p className="empty-text" role="status">계획을 모두 완료했어요!</p>
      )}
      <ul id={listId} ref={list} className={`sortable-list ${variant === "agenda" ? "agenda-items" : ""}`}>
        {visibleItems.map((item, index) => {
          const category = categoryFor(data, item.categoryId);
          const targetIndex = items.findIndex((entry) => entry.id === dragView?.target);
          const sourceIndex = items.findIndex((entry) => entry.id === dragView?.id);
          return (
            <li key={item.id} data-plan-id={item.id}
              className={`${variant === "agenda" ? "agenda-item" : "todo-item"} ${item.done ? "done" : ""} ${dragView?.id === item.id ? "order-dragging" : ""} ${dragView?.target === item.id && dragView.id !== item.id ? (targetIndex < sourceIndex ? "order-drop-before" : "order-drop-after") : ""}`}>
              {editing ? (
                <button className="order-handle" aria-label={`${item.title} 순서 이동`}
                  title="끌어서 이동 · 키보드 위/아래 화살표로 이동 · Esc 취소"
                  disabled={locked || items.length < 2}
                  onPointerDown={(event) => startDrag(event, item.id)}
                  onPointerMove={(event) => {
                    const state = drag.current;
                    if (!state) return;
                    state.y = event.clientY;
                    state.moved ||= Math.abs(state.y - state.startY) > 6;
                    updateTarget();
                  }}
                  onPointerUp={() => {
                    const state = drag.current;
                    cancelDrag();
                    if (state?.moved) void move(state.id, state.target);
                  }}
                  onPointerCancel={cancelDrag}
                  onLostPointerCapture={cancelDrag}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") { cancelDrag(); return; }
                    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
                    event.preventDefault();
                    cancelDrag();
                    const target = items[index + (event.key === "ArrowUp" ? -1 : 1)];
                    if (target) void move(item.id, target.id);
                  }}><GripVertical size={19} /></button>
              ) : (
                <button className={`check ${item.done ? "checked" : ""}`}
                  aria-label={`${item.title} ${item.done ? "완료 취소" : "완료하기"}`}
                  aria-pressed={item.done} disabled={locked} onClick={() => onToggle(item)}>
                  {item.done && <Check size={16} />}
                </button>
              )}
              <button className="todo-title grow" onClick={() => onEdit(item)} disabled={editing}>
                <strong>
                  {variant === "sidebar" && !item.start && <i aria-hidden="true" style={{ background: category.color }} />}
                  {item.routineId && <Repeat2 size={13} />}
                  <span>{item.title}</span>
                </strong>
                {(item.start || variant === "agenda") && <small>
                  <i style={{ background: category.color }} />
                  {variant === "agenda" && category.name}
                  {variant === "agenda" && item.start && " · "}
                  {item.start && `${item.start}–${item.end}`}
                </small>}
                <PlanOrigin plan={item} />
              </button>
              {editing && (
                <div className="order-arrows">
                  <button className="order-arrow" aria-label={`${item.title} 위로 이동`}
                    disabled={locked || index === 0} onClick={() => void move(item.id, items[index - 1].id)}>
                    <ArrowUp size={16} />
                  </button>
                  <button className="order-arrow" aria-label={`${item.title} 아래로 이동`}
                    disabled={locked || index === items.length - 1} onClick={() => void move(item.id, items[index + 1].id)}>
                    <ArrowDown size={16} />
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <span className="sr-only" role="status">{saving ? "순서 저장 중…" : notice}</span>
      {error && <p className="error order-error" role="alert">{error}</p>}
    </div>
  );
}
