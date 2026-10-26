import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import {
  Lock,
  Save,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Trash2,
} from "lucide-react";
import {
  MOODS,
  dateLabel,
  dateKey,
  shiftDay,
  type Planner,
  itemsFor,
  stats,
} from "./domain";
import { message, type Stored } from "./api";
import { Modal } from "./Forms";
type Props = {
  data: Planner;
  date: string;
  setDate: (d: string) => void;
  commit: (fn: (d: Planner) => Planner) => Promise<void>;
  busy: boolean;
  onDirty: (b: boolean) => void;
  refresh: () => Promise<Stored | undefined>;
  toast: (m: string) => void;
};
export function Journal({
  data,
  date,
  setDate,
  commit,
  busy,
  onDirty,
  refresh,
  toast,
}: Props) {
  const isToday = date === dateKey();
  const dayWord = isToday ? "오늘" : "선택한 날";
  const saved = data.journals.find((j) => j.date === date),
    base = useRef(saved?.updatedAt || "");
  const [body, setBody] = useState(saved?.body || ""),
    [mood, setMood] = useState(saved?.mood || "보통"),
    [dirty, setDirty] = useState(false),
    [error, setError] = useState("");
  const [deleteVersion, setDeleteVersion] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const deletePending = useRef(false);
  const cancelDeleteRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLDivElement>(null);
  const storyRef = useRef<HTMLTextAreaElement>(null);
  const deleteDescriptionId = useId();
  function focusEditor() {
    headingRef.current?.scrollIntoView({ block: "start", behavior: "instant" });
    storyRef.current?.focus({ preventScroll: true });
  }
  useLayoutEffect(() => {
    focusEditor();
  }, [date]);
  function selectJournalDate(nextDate: string) {
    if (busy || deletePending.current) return;
    if (nextDate === date) focusEditor();
    else setDate(nextDate);
  }
  function cancelDelete() {
    if (busy || deletePending.current) return;
    setDeleteVersion(null);
    setDeleteError("");
  }
  async function deleteJournal() {
    if (deleteVersion === null || busy || deletePending.current) return;
    deletePending.current = true;
    setDeleting(true);
    setDeleteError("");
    try {
      await commit((d) => {
        const current = d.journals.find((j) => j.date === date);
        if ((current?.updatedAt || "") !== deleteVersion)
          throw Error("이 일지가 다른 기기에서 변경됐어요. 취소 후 ‘최신 글 확인’으로 확인한 뒤 다시 삭제해 주세요.");
        return { ...d, journals: d.journals.filter((j) => j.date !== date) };
      });
      base.current = "";
      setBody("");
      setMood("보통");
      setDirty(false);
      onDirty(false);
      setError("");
      setDeleteVersion(null);
      toast(`${dateLabel(date)} 일지를 삭제했어요.`);
    } catch (e) {
      setDeleteError(message(e));
    } finally {
      deletePending.current = false;
      setDeleting(false);
    }
  }
  const count = stats(itemsFor(data, date));
  useEffect(() => {
    onDirty(dirty);
    return () => onDirty(false);
  }, [dirty, onDirty]);
  useEffect(() => {
    if (!dirty) {
      setBody(saved?.body || "");
      setMood(saved?.mood || "보통");
      base.current = saved?.updatedAt || "";
    }
  }, [saved?.updatedAt, saved?.body, saved?.mood, dirty]);
  useEffect(() => {
    const handle = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handle);
    return () => window.removeEventListener("beforeunload", handle);
  }, [dirty]);
  async function save() {
    if (busy || deletePending.current) return;
    setError("");
    try {
      await commit((d) => {
        const current = d.journals.find((j) => j.date === date);
        if ((current?.updatedAt || "") !== base.current)
          throw Error(
            "다른 기기에서 이 일지가 수정됐어요. 아래 ‘최신 글 확인’을 눌러 확인해 주세요. 현재 작성 중인 내용은 유지돼요.",
          );
        return {
          ...d,
          journals: [
            ...d.journals.filter((j) => j.date !== date),
            { date, mood, body, updatedAt: new Date().toISOString() },
          ],
        };
      });
      setDirty(false);
      toast(`${dayWord}의 기록을 저장했어요.`);
    } catch (e) {
      setError(message(e));
    }
  }
  const changedElsewhere = dirty && (saved?.updatedAt || "") !== base.current;
  return (
    <>
      <section className="card journal-card">
        <div className="row between">
          <div ref={headingRef} className="journal-heading">
            <div className="eyebrow">A PAGE FOR YOUR DAY</div>
            <h2>{dateLabel(date)}</h2>
          </div>
          <span className="badge">
            <Lock size={12} />
            나만 보기
          </span>
        </div>
        <div className="journal-date">
          <div className="row">
            <button
              className="icon"
              aria-label="이전 날 일지"
              disabled={busy || deleting}
              onClick={() => selectJournalDate(shiftDay(date, -1))}
            >
              <ChevronLeft size={17} />
            </button>
            <button className="outline" disabled={busy || deleting} onClick={() => selectJournalDate(dateKey())}>
              오늘
            </button>
            <button
              className="icon"
              aria-label="다음 날 일지"
              disabled={busy || deleting}
              onClick={() => selectJournalDate(shiftDay(date, 1))}
            >
              <ChevronRight size={17} />
            </button>
          </div>
          <label className="inline-label">
            기록할 날짜
            <input
              type="date"
              value={date}
              required
              disabled={busy || deleting}
              onInput={(e) => {
                if (e.currentTarget.value) selectJournalDate(e.currentTarget.value);
              }}
            />
          </label>
          <small>
            {count.done} / {count.total}개의 계획 완료
          </small>
        </div>
        <h3>{dayWord}의 기분</h3>
        <div className="moods">
          {MOODS.map(([emoji, name]) => (
            <button
              key={name}
              className={mood === name ? "selected" : ""}
              aria-pressed={mood === name}
              disabled={busy || deleting}
              onClick={() => {
                setMood(name);
                setDirty(true);
              }}
            >
              <span>{emoji}</span>
              {name}
            </button>
          ))}
        </div>
        <label className="story-label">
          {dayWord}의 이야기
          <textarea
            ref={storyRef}
            disabled={busy || deleting}
            maxLength={15000}
            value={body}
            onChange={(e) => {
              setBody(e.target.value);
              setDirty(true);
            }}
            placeholder={
              isToday
                ? "오늘 새롭게 배운 건 무엇이었나요?\n잘한 일도, 조금 아쉬웠던 일도 편하게 남겨 보세요.\n내일의 나에게 해주고 싶은 말은 무엇인가요?"
                : date < dateKey()
                  ? "이날 새롭게 배운 건 무엇이었나요?\n기억에 남는 일과 느꼈던 마음을 편하게 남겨 보세요."
                  : "이날 남기고 싶은 생각이나 기대를 적어 보세요."
            }
          />
        </label>
        <div className="row between muted small">
          <span>
            {dirty
              ? "저장하지 않은 변경 사항이 있어요."
              : saved
                ? `저장됨 · ${new Date(saved.updatedAt).toLocaleString("ko-KR")}`
                : "첫 번째 기록을 남겨 보세요."}
          </span>
          <span>{body.length.toLocaleString()} / 15,000</span>
        </div>
        {changedElsewhere && (
          <p className="error">
            다른 기기의 새 기록이 있어요. 현재 초안을 복사해 둔 뒤 최신 글을
            확인해 주세요.
          </p>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="journal-actions">
          {saved && (
            <button
              className="danger"
              disabled={busy || deleting}
              aria-haspopup="dialog"
              onClick={() => {
                setDeleteError("");
                setDeleteVersion(base.current);
              }}
            >
              <Trash2 size={16} />
              일지 삭제
            </button>
          )}
          <button
            className="text-button"
            disabled={busy || deleting}
            onClick={async () => {
              if (
                dirty &&
                !confirm("저장하지 않은 초안 대신 서버의 최신 글을 불러올까요?")
              )
                return;
              const latest = await refresh();
              if (!latest) {
                setError("최신 글을 불러오지 못했어요. 현재 초안을 유지했어요.");
                return;
              }
              const fresh = latest.data.journals.find((j) => j.date === date);
              setBody(fresh?.body || "");
              setMood(fresh?.mood || "보통");
              base.current = fresh?.updatedAt || "";
              setDirty(false);
              setError("");
            }}
          >
            <RefreshCw size={14} />
            다른 기기의 최신 글 확인
          </button>
          <button
            className="primary"
            onClick={() => void save()}
            disabled={busy || deleting}
          >
            <Save size={16} />
            {busy && !deleting ? "저장 중…" : "기록 저장"}
          </button>
        </div>
      </section>
      <section className="card archive">
        <div className="row between">
          <h3>차곡차곡 쌓인 기록</h3>
          <span className="badge">{data.journals.length}</span>
        </div>
        {data.journals.length ? (
          data.journals
            .slice()
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((j) => (
              <button
                key={j.date}
                disabled={busy || deleting}
                onClick={() => selectJournalDate(j.date)}
                className={j.date === date ? "active" : ""}
              >
                <span>{dateLabel(j.date)}</span>
                <small>
                  {MOODS.find((m) => m[1] === j.mood)?.[0]} {j.mood}
                </small>
              </button>
            ))
        ) : (
          <p className="hint">첫 번째 기록을 기다리고 있어요.</p>
        )}
      </section>
      {deleteVersion !== null && (
        <Modal
          title="이 일지를 삭제할까요?"
          className="delete-confirmation-modal"
          role="alertdialog"
          describedBy={deleteDescriptionId}
          initialFocusRef={cancelDeleteRef}
          onClose={cancelDelete}
          busy={busy || deleting}
        >
          <p className="hint" id={deleteDescriptionId}>
            {dateLabel(date)}의 글과 기분 기록이 삭제돼요.
            {dirty && " 저장하지 않은 수정 내용도 함께 지워져요."}
            {" 삭제 후에는 되돌릴 수 없어요."}
          </p>
          {deleteError && <p className="error" role="alert">{deleteError}</p>}
          <div className="delete-confirmation-actions">
            <button ref={cancelDeleteRef} className="outline" disabled={busy || deleting} onClick={cancelDelete}>
              취소
            </button>
            <button className="danger" disabled={busy || deleting} onClick={() => void deleteJournal()}>
              <Trash2 size={16} />
              {deleting ? "삭제 중…" : "삭제"}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
