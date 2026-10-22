import { useEffect, useRef, useState } from "react";
import {
  Lock,
  ImagePlus,
  Save,
  ChevronLeft,
  ChevronRight,
  Trash2,
  RefreshCw,
} from "lucide-react";
import {
  MOODS,
  dateLabel,
  dateKey,
  shiftDay,
  uid,
  type Planner,
  type Photo,
  itemsFor,
  stats,
} from "./domain";
import { compressImage, putPhoto, photoURL, removePhoto } from "./photos";
import { message, type Stored } from "./api";
import { Modal } from "./Forms";
type Props = {
  data: Planner;
  date: string;
  setDate: (d: string) => void;
  userId: string;
  commit: (fn: (d: Planner) => Planner) => Promise<void>;
  busy: boolean;
  onDirty: (b: boolean) => void;
  refresh: () => Promise<Stored | undefined>;
  toast: (m: string) => void;
};
function PhotoTile({
  photo,
  onDelete,
  onView,
}: {
  photo: Photo;
  onDelete: () => void;
  onView: (url: string) => void;
}) {
  const [url, setUrl] = useState(""),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true,
      local = "";
    const load = () =>
      photoURL(photo.path)
        .then((u) => {
          if (active) {
            if (local.startsWith("blob:")) URL.revokeObjectURL(local);
            local = u;
            setUrl(u);
          } else if (u.startsWith("blob:")) URL.revokeObjectURL(u);
        })
        .catch((e) => setError(message(e)));
    void load();
    const timer = setInterval(load, 3000000);
    return () => {
      active = false;
      clearInterval(timer);
      if (local.startsWith("blob:")) URL.revokeObjectURL(local);
    };
  }, [photo.path]);
  return (
    <div className="photo-tile">
      {url ? (
        <button
          className="photo-view"
          onClick={() => onView(url)}
          aria-label="사진 크게 보기"
        >
          <img src={url} alt={`${dateLabel(photo.date)}의 기록 사진`} />
        </button>
      ) : (
        <p className="hint">{error || "사진 불러오는 중…"}</p>
      )}
      <button
        className="photo-delete icon"
        onClick={onDelete}
        aria-label="사진 삭제"
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
}
export function Journal({
  data,
  date,
  setDate,
  userId,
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
    [error, setError] = useState(""),
    [uploading, setUploading] = useState(false),
    [view, setView] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const photos = data.photos.filter((p) => p.date === date),
    count = stats(itemsFor(data, date));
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
  }, [saved?.updatedAt, dirty]);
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
    setError("");
    try {
      await commit((d) => {
        const current = d.journals.find((j) => j.date === date);
        if ((current?.updatedAt || "") !== base.current)
          throw Error(
            "다른 기기에서 이 일지가 수정됐어. 아래 ‘최신 글 확인’을 눌러 확인해줘. 현재 작성 중인 내용은 유지돼.",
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
      toast(`${dayWord}의 기록을 저장했어.`);
    } catch (e) {
      setError(message(e));
    }
  }
  async function upload(file: File) {
    setUploading(true);
    let path = "";
    try {
      const id = uid();
      path = `${userId}/${date}/${id}.jpg`;
      const blob = await compressImage(file);
      await putPhoto(blob, path);
      await commit((d) => {
        if (d.photos.filter((p) => p.date === date).length >= 3)
          throw Error("사진은 하루에 3장까지 저장할 수 있어.");
        return { ...d, photos: [...d.photos, { id, date, path }] };
      });
      toast("사진을 저장했어.");
    } catch (e) {
      if (path) await removePhoto(path).catch(() => {});
      setError(message(e));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }
  const changedElsewhere = dirty && (saved?.updatedAt || "") !== base.current;
  return (
    <>
      <section className="card journal-card">
        <div className="row between">
          <div>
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
              onClick={() => setDate(shiftDay(date, -1))}
            >
              <ChevronLeft size={17} />
            </button>
            <button className="outline" onClick={() => setDate(dateKey())}>
              오늘
            </button>
            <button
              className="icon"
              aria-label="다음 날 일지"
              onClick={() => setDate(shiftDay(date, 1))}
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
              onInput={(e) => {
                if (e.currentTarget.value) setDate(e.currentTarget.value);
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
            maxLength={15000}
            value={body}
            onChange={(e) => {
              setBody(e.target.value);
              setDirty(true);
            }}
            placeholder={
              isToday
                ? "오늘 새롭게 배운 건 무엇이었어?\n잘한 일도, 조금 아쉬웠던 일도 편하게 남겨봐.\n내일의 나에게 해주고 싶은 말은?"
                : date < dateKey()
                  ? "이날 새롭게 배운 건 무엇이었어?\n기억에 남는 일과 느꼈던 마음을 편하게 남겨봐."
                  : "이날 남기고 싶은 생각이나 기대를 적어봐."
            }
          />
        </label>
        <div className="row between muted small">
          <span>
            {dirty
              ? "저장하지 않은 변경 사항이 있어."
              : saved
                ? `저장됨 · ${new Date(saved.updatedAt).toLocaleString("ko-KR")}`
                : "첫 번째 기록을 남겨봐."}
          </span>
          <span>{body.length.toLocaleString()} / 15,000</span>
        </div>
        {changedElsewhere && (
          <p className="error">
            다른 기기의 새 기록이 있어. 현재 초안을 복사해 둔 뒤 최신 글을
            확인해줘.
          </p>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="journal-actions">
          <button
            className="text-button"
            onClick={async () => {
              if (
                dirty &&
                !confirm("저장하지 않은 초안 대신 서버의 최신 글을 불러올까?")
              )
                return;
              const latest = await refresh();
              if (!latest) {
                setError("최신 글을 불러오지 못했어. 현재 초안을 유지했어.");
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
            disabled={busy || uploading}
          >
            <Save size={16} />
            {busy ? "저장 중…" : "기록 저장"}
          </button>
        </div>
      </section>
      <section className="card photo-card" aria-label={`${dayWord}의 사진`}>
        <div className="row between">
          <div>
            <div className="eyebrow">LITTLE MOMENTS, YOUR DAY</div>
            <h2>{dayWord}의 사진</h2>
            <p className="hint">글로 다 담지 못한 하루의 한 장면.</p>
          </div>
          <span className="badge">
            <Lock size={12} />
            나만 보기
          </span>
        </div>
        <div className="row between muted small">
          <span>{date.replaceAll("-", ". ")}</span>
          <span>{photos.length} / 3</span>
        </div>
        <div className="photo-grid">
          {photos.map((photo) => (
            <PhotoTile
              key={photo.id}
              photo={photo}
              onView={setView}
              onDelete={() => {
                if (!confirm("이 사진을 삭제할까?")) return;
                void commit((d) => ({
                  ...d,
                  photos: d.photos.filter((p) => p.id !== photo.id),
                }))
                  .then(() => removePhoto(photo.path))
                  .then(() => toast("사진을 삭제했어."))
                  .catch((e) => setError(message(e)));
              }}
            />
          ))}
          {photos.length < 3 && (
            <button
              className="photo-add"
              disabled={uploading || busy}
              onClick={() => fileRef.current?.click()}
            >
              <ImagePlus size={28} />
              <strong>
                {uploading ? "사진 저장 중…" : `${dayWord}의 순간 남기기`}
              </strong>
              <small>소소한 장면도 오래 기억될 수 있도록.</small>
              <span>＋ 사진 추가</span>
            </button>
          )}
        </div>
        <input
          ref={fileRef}
          hidden
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label="사진 파일 선택"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void upload(f);
          }}
        />
        <p className="hint tiny">
          하루 3장 · 사진은 용량을 줄여 저장해. 일지와 별도로 바로 저장돼.
        </p>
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
                onClick={() => setDate(j.date)}
                className={j.date === date ? "active" : ""}
              >
                <span>{dateLabel(j.date)}</span>
                <small>
                  {MOODS.find((m) => m[1] === j.mood)?.[0]} {j.mood}
                </small>
              </button>
            ))
        ) : (
          <p className="hint">첫 번째 기록을 기다리고 있어.</p>
        )}
      </section>
      {view && (
        <Modal title={`${dayWord}의 한 장면`} onClose={() => setView("")}>
          <img className="full-photo" src={view} alt="확대된 일지 사진" />
        </Modal>
      )}
    </>
  );
}
