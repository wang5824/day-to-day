import { useCallback, useEffect, useRef, useState } from "react";
import { Users, Plus, Copy, Lock, ChevronRight } from "lucide-react";
import {
  supabase,
  rpc,
  message,
  type Profile,
  type FriendSummary,
  type FriendRequest,
} from "./api";
import { durationLabel } from "./domain";
import { Modal } from "./Forms";
export function useFriends(date: string, enabled: boolean) {
  const [friends, setFriends] = useState<FriendSummary[]>([]),
    [requests, setRequests] = useState<FriendRequest[]>([]),
    [error, setError] = useState("");
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const current = ++generation.current;
    if (!supabase || !enabled) {
      setFriends([]);
      setRequests([]);
      return;
    }
    try {
      const [f, r] = await Promise.all([
        rpc<FriendSummary[]>("planner_friend_summary", { p_day: date }),
        rpc<FriendRequest[]>("planner_friend_requests"),
      ]);
      if (current !== generation.current) return;
      setFriends(f);
      setRequests(r);
      setError("");
    } catch (e) {
      if (current !== generation.current) return;
      setError(message(e));
    }
  }, [date, enabled]);
  useEffect(() => {
    void refresh();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 30000);
    return () => {
      generation.current++;
      clearInterval(t);
    };
  }, [refresh]);
  return { friends, requests, error, refresh };
}
export function FriendDetails({
  friend,
  onClose,
}: {
  friend: FriendSummary;
  onClose: () => void;
}) {
  return (
    <Modal title={`${friend.display_name}의 할 일`} onClose={onClose}>
      <p className="hint">
        계획 {friend.total}개 중 {friend.done}개 완료 · 완료한 계획 시간{" "}
        {durationLabel(Number(friend.completed_minutes))}
      </p>
      {friend.tasks === null ? (
        <div className="empty">
          <Lock />
          <h3>할 일을 비공개로 설정했어요.</h3>
          <p>친구의 달성 현황만 볼 수 있어요.</p>
        </div>
      ) : friend.tasks.length ? (
        friend.tasks.map((t) => (
          <div className={`friend-task ${t.done ? "done" : ""}`} key={t.id}>
            <span>{t.done ? "✓" : "○"}</span>
            <strong>{t.title}</strong>
            <small>{t.start ? `${t.start} — ${t.end}` : "시간 미정"}</small>
          </div>
        ))
      ) : (
        <p className="empty">이날은 아직 등록한 계획이 없어요.</p>
      )}
    </Modal>
  );
}
export function FriendStrip({
  friends,
  onAll,
  onSelect,
}: {
  friends: FriendSummary[];
  onAll: () => void;
  onSelect: (f: FriendSummary) => void;
}) {
  return (
    <section className="card friend-strip">
      <div className="row between">
        <h3>함께 달리는 친구들</h3>
        <button className="text-button" onClick={onAll}>
          모두 보기 <ChevronRight size={14} />
        </button>
      </div>
      {friends.length ? (
        <div className="friend-mini-grid">
          {friends.slice(0, 4).map((f) => (
            <button
              key={f.id}
              className="friend-mini"
              onClick={() => onSelect(f)}
            >
              <span className="avatar">{f.display_name.slice(0, 1)}</span>
              <span>
                <strong>{f.display_name}</strong>
                <small>
                  {f.done} / {f.total} 완료
                </small>
              </span>
              <span className="muted small">
                {f.total ? Math.round((f.done / f.total) * 100) : 0}%
              </span>
            </button>
          ))}
        </div>
      ) : (
        <button className="empty-friend" onClick={onAll}>
          <Users size={20} />
          <span>함께 꾸준히 해나갈 친구를 만나 보세요.</span>
          <Plus size={16} />
        </button>
      )}
    </section>
  );
}
export function FriendsPage({
  profile,
  setProfile,
  date,
  setDate,
  friendState,
  toast,
  onSelect,
}: {
  profile: Profile;
  setProfile: (p: Profile) => void;
  date: string;
  setDate: (s: string) => void;
  friendState: ReturnType<typeof useFriends>;
  toast: (s: string) => void;
  onSelect: (f: FriendSummary) => void;
}) {
  const { friends, requests, error, refresh } = friendState;
  const [connect, setConnect] = useState(false),
    [code, setCode] = useState(""),
    [busy, setBusy] = useState(false),
    [requestError, setRequestError] = useState("");
  async function act(fn: () => Promise<unknown>, success: string) {
    setBusy(true);
    try {
      await fn();
      await refresh();
      toast(success);
    } catch (e) {
      toast(message(e));
    } finally {
      setBusy(false);
    }
  }
  if (!supabase)
    return (
      <section className="card empty">
        <Users size={42} />
        <h2>함께라서, 더 꾸준하게.</h2>
        <p>지금은 이 브라우저에만 저장하는 로컬 모드예요.</p>
        <p>
          계정 연결을 설정한 사이트에서는 친구 코드로 연결하고
          <br />
          계획과 달성률을 함께 확인할 수 있어요.
        </p>
        <span className="badge">친구 기능은 계정 로그인 후 이용할 수 있어요</span>
      </section>
    );
  return (
    <section className="card friends-page">
      <div className="row between">
        <h2>
          나의 스터디 메이트 <span className="count">{friends.length}</span>
        </h2>
        <button className="primary" onClick={() => setConnect(true)}>
          <Plus size={16} />
          친구 연결
        </button>
      </div>
      <div className="friend-code">
        <small>내 친구 코드</small>
        <strong>{profile.friend_code}</strong>
        <button
          className="outline"
          onClick={() =>
            navigator.clipboard
              .writeText(profile.friend_code)
              .then(() => toast("친구 코드를 복사했어요."))
              .catch(() => toast("코드를 직접 선택해서 복사해 주세요."))
          }
        >
          <Copy size={14} />
          복사
        </button>
      </div>
      <p className="hint">
        친구와 같은 사이트에 로그인한 뒤 코드를 교환해 주세요. 수락하면 선택한 날의
        계획 개수·달성률·완료한 계획 시간이 서로 보여요. 일지와 메모는 계속
        나만 볼 수 있어요.
      </p>
      <label className="switch-row share-row">
        <span>
          <strong>친구에게 할 일 공개</strong>
          <small>수락한 친구에게 할 일 제목·시간·완료 상태를 공유해요.</small>
        </span>
        <input
          type="checkbox"
          role="switch"
          disabled={busy}
          checked={profile.share_tasks}
          onChange={(e) => {
            const share = e.target.checked;
            void act(async () => {
              await rpc("update_planner_profile", {
                p_name: profile.display_name,
                p_share: share,
              });
              setProfile({ ...profile, share_tasks: share });
            }, "공개 설정을 변경했어요.");
          }}
        />
      </label>
      {requests.length > 0 && (
        <div className="requests">
          <h3>친구 요청</h3>
          {requests.map((r) => (
            <div className="request-row" key={r.id}>
              <div>
                <strong>{r.display_name}</strong>
                <small>
                  {r.incoming ? "친구 요청을 보냈어요." : "수락을 기다리고 있어요."}
                </small>
              </div>
              <div className="row">
                {r.incoming && (
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() =>
                      void act(
                        () =>
                          rpc("respond_planner_friend", {
                            p_id: r.id,
                            p_accept: true,
                          }),
                        "친구와 연결됐어요.",
                      )
                    }
                  >
                    수락
                  </button>
                )}
                <button
                  className="outline"
                  disabled={busy}
                  onClick={() =>
                    void act(
                      () =>
                        rpc("respond_planner_friend", {
                          p_id: r.id,
                          p_accept: false,
                        }),
                      "요청을 정리했어요.",
                    )
                  }
                >
                  {r.incoming ? "거절" : "요청 취소"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <label className="inline-label activity-date">
        활동 날짜
        <input
          type="date"
          value={date}
          onInput={(e) => {
            if (e.currentTarget.value) setDate(e.currentTarget.value);
          }}
        />
      </label>
      {error && (
        <p role="alert" className="error">
          {error}
          <button className="text-button" onClick={() => void refresh()}>
            다시 불러오기
          </button>
        </p>
      )}
      <div className="friends-grid">
        {friends.map((f) => {
          const percent = f.total ? Math.round((f.done / f.total) * 100) : 0;
          return (
            <article className="friend-card" key={f.id}>
              <div className="row between">
                <button
                  className="avatar big"
                  aria-label={`${f.display_name}의 할 일`}
                  onClick={() => onSelect(f)}
                >
                  {f.display_name.slice(0, 1)}
                </button>
                <button
                  className="text-button muted tiny"
                  disabled={busy}
                  onClick={() => {
                    if (confirm(`${f.display_name}님과 친구 연결을 해제할까요?`))
                      void act(
                        () => rpc("remove_planner_friend", { p_friend: f.id }),
                        "친구 연결을 해제했어요.",
                      );
                  }}
                >
                  연결 해제
                </button>
              </div>
              <button className="friend-name" onClick={() => onSelect(f)}>
                {f.display_name}
              </button>
              <button className="text-button" onClick={() => onSelect(f)}>
                오늘의 할 일 보기 <ChevronRight size={14} />
              </button>
              <p className="hint">
                계획 {f.total}개 중 {f.done}개 완료
              </p>
              <strong className="friend-time">
                {durationLabel(Number(f.completed_minutes))}
              </strong>
              <p className="tiny muted">완료한 계획에 배정한 시간</p>
              <div className="row between small">
                <span>이날의 달성률</span>
                <strong>{percent}%</strong>
              </div>
              <div className="progress">
                <span style={{ width: `${percent}%` }} />
              </div>
              <button
                className="outline full"
                disabled={busy || f.cheered}
                onClick={() =>
                  void act(
                    () =>
                      rpc("cheer_planner_friend", {
                        p_friend: f.id,
                        p_day: date,
                      }),
                    "응원을 보냈어요!",
                  )
                }
              >
                👏 {f.cheered ? "응원했어요!" : "응원하기"}
              </button>
              {f.cheers_received > 0 && (
                <p className="tiny encouragement">
                  👏 이 친구가 나에게 응원을 보냈어요!
                </p>
              )}
            </article>
          );
        })}
      </div>
      {!friends.length && (
        <div className="empty">
          <Users size={32} />
          <h3>함께 쌓아가는 하루.</h3>
          <p>친구 코드를 교환하고 첫 스터디 메이트를 연결해 보세요.</p>
        </div>
      )}
      <p className="friends-footer">
        서로의 속도는 달라도, 함께 쌓아가는 하루.
      </p>
      {connect && (
        <Modal
          title="친구와 연결하기"
          onClose={() => setConnect(false)}
          busy={busy}
        >
          <p className="hint">
            친구에게 받은 코드를 입력해 주세요. 친구가 수락하면 서로의 달성 현황을 볼
            수 있어요.
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setRequestError("");
              try {
                await rpc("request_planner_friend", { p_code: code.trim() });
                await refresh();
                setConnect(false);
                setCode("");
                toast("친구 요청을 보냈어요.");
              } catch (e) {
                setRequestError(message(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            <label>
              친구 코드
              <input
                value={code}
                autoFocus
                required
                pattern="[A-Fa-f0-9]{12}"
                maxLength={12}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="12자리 친구 코드"
              />
            </label>
            <p className="hint">
              친구도 같은 사이트에서 로그인해야 연결할 수 있어요.
            </p>
            {requestError && (
              <p className="error" role="alert">
                {requestError}
              </p>
            )}
            <button className="primary full" disabled={busy}>
              친구 요청 보내기
            </button>
          </form>
        </Modal>
      )}
    </section>
  );
}
