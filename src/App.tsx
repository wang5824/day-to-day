import { useCallback, useEffect, useState } from "react";
import {
  CalendarCheck,
  LayoutGrid,
  CalendarDays,
  Clock,
  BookOpen,
  NotebookPen,
  Users,
  Plus,
  RefreshCw,
  Menu,
  Check,
  ArrowUpRight,
  LogOut,
  Leaf,
  X,
  Cloud,
  AlertCircle,
} from "lucide-react";
import { usePlanner } from "./usePlanner";
import { supabase, configError, message, rpc, type FriendSummary } from "./api";
import {
  dateKey,
  dateLabel,
  shiftDay,
  itemsFor,
  stats,
  categoryFor,
  toggleItem,
  durationLabel,
  uid,
  type DayItem,
  type Note,
  type Plan,
  type Routine,
  type Planner,
} from "./domain";
import {
  Modal,
  PlanForm,
  NoteForm,
  CategoryForm,
  type PlanSeed,
} from "./Forms";
import { FocusTimer } from "./Timer";
import { Calendar, Timeline, Routines, Notes } from "./PlannerViews";
import { Journal } from "./Journal";
import { FriendsPage, FriendStrip, FriendDetails, useFriends } from "./Friends";
type Page = "today" | "calendar" | "timeline" | "notes" | "journal" | "friends";
const NAV = [
  ["today", "오늘의 플랜", LayoutGrid],
  ["calendar", "월간 캘린더", CalendarDays],
  ["timeline", "타임라인", Clock],
  ["notes", "기억해둘 일", BookOpen],
  ["journal", "오늘의 일지", NotebookPen],
  ["friends", "친구와 함께", Users],
] as const;
const TITLES: Record<Page, string> = {
  today: "오늘도 나만의 속도로.",
  calendar: "나의 하루가 모이는 곳.",
  timeline: "하루에 집중을 더해봐.",
  notes: "잊지 않도록, 여기 담아두기.",
  journal: "오늘을 기록하고, 내일로.",
  friends: "함께라서, 더 꾸준하게.",
};
function Login() {
  const [email, setEmail] = useState(""),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  return (
    <div className="login-screen">
      <div className="login-card">
        <CalendarCheck className="login-icon" size={46} />
        <div className="wordmark">day to day</div>
        <p>조금 더 나다운 하루.</p>
        <h1>나의 하루가 모이는 곳.</h1>
        <p className="hint">
          계획부터 실천까지, 차곡차곡 쌓이는 나의 기록.
          <br />
          로그인하고 어디서든 이어가봐.
        </p>
        <button
          className="primary full"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const { error } = await supabase!.auth.signInWithOAuth({
              provider: "google",
              options: { redirectTo: window.location.origin },
            });
            if (error) {
              setNotice(message(error));
              setBusy(false);
            }
          }}
        >
          Google 계정으로 시작하기
        </button>
        <div className="divider">또는</div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            const { error } = await supabase!.auth.signInWithOtp({
              email: email.trim(),
              options: { emailRedirectTo: window.location.origin },
            });
            setNotice(
              error
                ? message(error)
                : "이메일로 로그인 링크를 보냈어. 메일함을 확인해줘.",
            );
            setBusy(false);
          }}
        >
          <label>
            이메일 주소
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="you@example.com"
            />
          </label>
          <button className="outline full" disabled={busy}>
            이메일로 로그인 링크 받기
          </button>
        </form>
        {notice && (
          <p role="status" className="hint">
            {notice}
          </p>
        )}
        <p className="tiny muted">일지와 사진은 나만 볼 수 있어.</p>
      </div>
    </div>
  );
}
export default function App() {
  const planner = usePlanner(),
    {
      data,
      profile,
      setProfile,
      user,
      authReady,
      loading,
      busy,
      error,
      refresh,
      commit,
    } = planner;
  const [page, setPage] = useState<Page>("calendar"),
    [date, setDate] = useState(dateKey()),
    [month, setMonth] = useState(dateKey()),
    [filter, setFilter] = useState("all"),
    [dayView, setDayView] = useState(false),
    [mobile, setMobile] = useState(false);
  const [planSeed, setPlanSeed] = useState<PlanSeed | null>(null),
    [noteSeed, setNoteSeed] = useState<Note | null | undefined>(undefined),
    [categories, setCategories] = useState(false),
    [account, setAccount] = useState(false),
    [name, setName] = useState("");
  const [toastText, setToast] = useState(""),
    [friend, setFriend] = useState<FriendSummary | null>(null),
    [journalDirty, setJournalDirty] = useState(false);
  const friendState = useFriends(date, !!user),
    onDirty = useCallback((b: boolean) => setJournalDirty(b), []),
    toast = useCallback((m: string) => setToast(m), []);
  useEffect(() => {
    if (toastText) {
      const t = setTimeout(() => setToast(""), 5500);
      return () => clearTimeout(t);
    }
  }, [toastText]);
  const navigate = (p: Page) => {
    if (
      page === "journal" &&
      p !== page &&
      journalDirty &&
      !confirm("저장하지 않은 일지 초안이 있어. 이동할까?")
    )
      return;
    setPage(p);
    setMobile(false);
  };
  const selectDate = (d: string) => {
    if (
      page === "journal" &&
      d !== date &&
      journalDirty &&
      !confirm("저장하지 않은 일지 초안이 있어. 날짜를 바꿀까?")
    )
      return;
    setDate(d);
  };
  const act = (fn: (d: Planner) => Planner) =>
    commit(fn).catch((e) => toast(message(e)));
  const add = (d = date, start?: string) => {
    setPlanSeed({
      date: d,
      ...(start
        ? {
            start,
            end: start.startsWith("23")
              ? "23:59"
              : `${String(Number(start.slice(0, 2)) + 1).padStart(2, "0")}:00`,
          }
        : {}),
    });
  };
  const edit = (item: DayItem) =>
    setPlanSeed(
      item.routineId
        ? { routine: data.routines.find((r) => r.id === item.routineId) }
        : item,
    );
  const current = itemsFor(data, date),
    summary = stats(current),
    journal = data.journals.find((j) => j.date === date);
  const deadlineNotes = data.notes.filter(
    (n) => !n.done && n.deadline && n.deadline <= shiftDay(dateKey(), 7),
  );
  if (configError)
    return (
      <div className="login-screen">
        <div className="card">
          <h1>연결 설정을 확인해줘.</h1>
          <p>{configError}</p>
        </div>
      </div>
    );
  if (!authReady || loading)
    return (
      <div className="loading-screen">
        <CalendarCheck size={40} />
        <p>나의 하루를 불러오는 중…</p>
      </div>
    );
  if (supabase && !user) return <Login />;
  if (!profile)
    return (
      <div className="login-screen">
        <div className="card">
          <h2>기록을 불러오지 못했어.</h2>
          <p className="error">{error}</p>
          <button className="primary" onClick={() => window.location.reload()}>
            다시 연결하기
          </button>
          <p className="hint">
            처음 배포했다면 README의 데이터베이스 설정을 확인해줘.
          </p>
        </div>
      </div>
    );
  return (
    <div className="app-shell">
      <button
        aria-label="메뉴 닫기"
        className={`mobile-backdrop ${mobile ? "show" : ""}`}
        onClick={() => setMobile(false)}
      />
      <aside className={`sidebar ${mobile ? "open" : ""}`}>
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            navigate("today");
          }}
        >
          <CalendarCheck size={36} strokeWidth={1.5} />
          <span>
            <strong>day to day</strong>
            <small>조금 더 나다운 하루.</small>
          </span>
        </a>
        <div className="workspace-label">MY WORKSPACE</div>
        <nav>
          {NAV.map(([id, label, Icon]) => (
            <button
              key={id}
              className={page === id ? "active" : ""}
              onClick={() => navigate(id)}
            >
              <Icon size={19} strokeWidth={1.6} />
              <span>{label}</span>
              {id === "friends" && friendState.friends.length > 0 && (
                <b className="nav-count">{friendState.friends.length}</b>
              )}
              {id === "friends" &&
                friendState.requests.some((r) => r.incoming) && (
                  <i className="notification-dot" />
                )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <p>
            작은 계획이 모여
            <br />
            <strong>더 나은 내일로.</strong>
          </p>
          <small>MAKE ROOM FOR YOUR GROWTH</small>
          <button
            className="sidebar-profile"
            onClick={() => {
              setName(profile.display_name);
              setAccount(true);
            }}
          >
            <span className="avatar">{profile.display_name.slice(0, 1)}</span>
            <span>
              <strong>{profile.display_name}</strong>
              <small>조금씩, 꾸준히</small>
            </span>
          </button>
        </div>
      </aside>
      <div className="app-body">
        <header className="topbar">
          <div className="row">
            <button
              className="icon mobile-menu"
              aria-label="메뉴 열기"
              onClick={() => setMobile(true)}
            >
              <Menu size={21} />
            </button>
            <span className="muted">내 스페이스</span>
            <span className="slash">/</span>
            <strong>{NAV.find((n) => n[0] === page)?.[1]}</strong>
          </div>
          <div className="row">
            <button
              className="sync-button"
              aria-label="최신 기록 불러오기"
              onClick={() => void refresh()}
              disabled={busy}
            >
              <RefreshCw size={13} className={busy ? "spin" : ""} />
              <span>
                {busy
                  ? "저장 중…"
                  : error
                    ? "연결 확인 필요"
                    : supabase
                      ? "동기화 완료"
                      : "브라우저에 저장됨"}
              </span>
            </button>
            <button
              className="avatar"
              aria-label="내 계정"
              onClick={() => {
                setName(profile.display_name);
                setAccount(true);
              }}
            >
              {profile.display_name.slice(0, 1)}
            </button>
          </div>
        </header>
        <main>
          <section className="page-heading">
            <div>
              <div className="eyebrow">A LITTLE PROGRESS, EVERY DAY</div>
              <h1>{TITLES[page]}</h1>
              <p>
                {page === "notes"
                  ? "메모부터 마감까지, 기억하고 싶은 일을 담아봐."
                  : page === "journal"
                    ? "배운 것, 느낀 것, 오래 기억하고 싶은 오늘."
                    : page === "friends"
                      ? "친구의 열심을 응원하고, 함께 성장해요."
                      : "계획부터 실천까지, 차곡차곡 쌓이는 나의 기록."}
              </p>
            </div>
            <button
              className="primary"
              onClick={() => (page === "notes" ? setNoteSeed(null) : add())}
            >
              <Plus size={17} />
              {page === "notes" ? "기억할 일 추가" : "계획 추가"}
            </button>
          </section>
          {!supabase && (
            <div className="local-banner">
              <Leaf size={15} />
              <span>
                로컬 모드 · 기록은 이 브라우저에 저장돼. 계정 동기화와 친구
                연결은 서버 연결 후 이용할 수 있어.
              </span>
            </div>
          )}
          {error && (
            <div className="error-banner" role="alert">
              <AlertCircle size={16} />
              <span>{error}</span>
              <button className="text-button" onClick={() => void refresh()}>
                최신 기록 불러오기
              </button>
            </div>
          )}
          <div className="content-grid">
            <div className="primary-column">
              {page === "today" && (
                <>
                  {deadlineNotes.length > 0 && (
                    <section className="deadline-banner">
                      <strong>다가오는 일, 잊지 말기</strong>
                      {deadlineNotes.slice(0, 5).map((n) => (
                        <button key={n.id} onClick={() => setNoteSeed(n)}>
                          {n.title}
                          <span>
                            {n.deadline < dateKey()
                              ? "마감 지남"
                              : n.deadline === dateKey()
                                ? "오늘 마감"
                                : n.deadline.slice(5).replace("-", "/")}
                          </span>
                        </button>
                      ))}
                    </section>
                  )}
                  <div className="stats-grid">
                    <div className="card">
                      <small>오늘의 계획</small>
                      <strong>
                        {summary.total}
                        <span>개</span>
                      </strong>
                    </div>
                    <div className="card">
                      <small>완료한 계획</small>
                      <strong>
                        {summary.done}
                        <span>개</span>
                      </strong>
                    </div>
                    <div className="card">
                      <small>한 걸음씩 나아가는 중</small>
                      <strong>
                        {summary.percent}
                        <span>%</span>
                      </strong>
                    </div>
                  </div>
                </>
              )}
              {page === "calendar" && (
                <Calendar
                  {...{
                    data,
                    date,
                    month,
                    setMonth,
                    filter,
                    setFilter,
                    dayView,
                    setDayView,
                  }}
                  setDate={selectDate}
                  onAdd={add}
                  onEdit={edit}
                  onCategories={() => setCategories(true)}
                />
              )}
              {(page === "today" || page === "timeline") && (
                <Timeline
                  data={data}
                  date={date}
                  setDate={selectDate}
                  onAdd={add}
                  onEdit={edit}
                />
              )}{" "}
              {page === "today" && (
                <Routines
                  data={data}
                  date={date}
                  busy={busy}
                  onAdd={() => setPlanSeed({ date, isRoutine: true })}
                  onEdit={(r) => setPlanSeed({ routine: r })}
                  onToggle={(i) => void act((d) => toggleItem(d, i))}
                />
              )}{" "}
              {page === "notes" && (
                <Notes
                  data={data}
                  busy={busy}
                  onAdd={() => setNoteSeed(null)}
                  onEdit={setNoteSeed}
                  onToggle={(n) =>
                    void act((d) => ({
                      ...d,
                      notes: d.notes.map((x) =>
                        x.id === n.id ? { ...x, done: !x.done } : x,
                      ),
                    }))
                  }
                  onPlan={(n) =>
                    setPlanSeed({
                      title: n.title,
                      date: n.deadline || dateKey(),
                    })
                  }
                />
              )}{" "}
              {page === "journal" && (
                <Journal
                  key={`${profile.id}:${date}`}
                  data={data}
                  date={date}
                  setDate={selectDate}
                  userId={profile.id}
                  commit={commit}
                  busy={busy}
                  onDirty={onDirty}
                  refresh={refresh}
                  toast={toast}
                />
              )}{" "}
              {page === "friends" ? (
                <FriendsPage
                  {...{ profile, setProfile, date, friendState, toast }}
                  setDate={selectDate}
                  onSelect={setFriend}
                />
              ) : (
                <FriendStrip
                  friends={friendState.friends}
                  onAll={() => navigate("friends")}
                  onSelect={setFriend}
                />
              )}
            </div>
            <aside className="right-column">
              <section className="card todo-card">
                <div className="todo-top">
                  <div className="row between">
                    <h3>
                      오늘의 할 일{" "}
                      <span className="count">{current.length}</span>
                    </h3>
                    <button
                      className="icon"
                      aria-label="선택 날짜에 계획 추가"
                      onClick={() => add()}
                    >
                      <Plus size={18} />
                    </button>
                  </div>
                  <p className="muted small">{dateLabel(date)}</p>
                  <div className="row between progress-label">
                    <span>
                      {summary.done} / {summary.total} 완료
                    </span>
                    <strong>{summary.percent}%</strong>
                  </div>
                  <div className="progress">
                    <span style={{ width: `${summary.percent}%` }} />
                  </div>
                  <div className="todo-items">
                    {current.map((item) => {
                      const c = categoryFor(data, item.categoryId);
                      return (
                        <div
                          key={item.id}
                          className={`todo-item ${item.done ? "done" : ""}`}
                        >
                          <button
                            className={`check ${item.done ? "checked" : ""}`}
                            aria-label={`${item.title} ${item.done ? "완료 취소" : "완료하기"}`}
                            disabled={busy}
                            onClick={() => void act((d) => toggleItem(d, item))}
                          >
                            {item.done && <Check size={13} />}
                          </button>
                          <button
                            className="todo-title"
                            onClick={() => edit(item)}
                          >
                            <strong>
                              {item.routineId && (
                                <span className="routine-mark">↻ </span>
                              )}
                              {item.title}
                            </strong>
                            <small>
                              <i style={{ background: c.color }} />
                              {item.start
                                ? `${item.start} — ${item.end}`
                                : "하루 종일"}
                            </small>
                          </button>
                        </div>
                      );
                    })}
                    {!current.length && (
                      <p className="empty-text">오늘은 어떤 하루를 만들까?</p>
                    )}
                  </div>
                  <button className="outline dashed full" onClick={() => add()}>
                    <Plus size={14} />할 일 추가하기
                  </button>
                </div>
                <div className="todo-footer">
                  <span>
                    <Clock size={13} />
                    시간 지정 계획
                  </span>
                  <strong>{durationLabel(summary.minutes)}</strong>
                </div>
              </section>
              {page !== "journal" && (
                <section className="card diary-preview">
                  <div className="row between">
                    <h3>
                      <BookOpen size={16} />
                      오늘의 일지
                    </h3>
                    <span className="badge">나만 보기</span>
                  </div>
                  <p>
                    {journal
                      ? journal.body.slice(0, 90) ||
                        `오늘의 기분: ${journal.mood}`
                      : "하루를 마무리하며, 나에게 한 줄."}
                  </p>
                  <button
                    className="text-button"
                    onClick={() => navigate("journal")}
                  >
                    {journal ? "오늘의 기록 이어 쓰기" : "오늘의 기록 남기기"}
                    <ArrowUpRight size={16} />
                  </button>
                </section>
              )}
              <FocusTimer
                key={profile.id}
                userId={profile.id}
                onMessage={toast}
              />
              <p className="side-note">
                {supabase
                  ? "계획과 일지는 계정에 저장돼."
                  : "계획과 일지는 이 브라우저에 저장돼."}
                <br />
                일지의 내용은 나만 볼 수 있어.
              </p>
              <div className="made-by">day to day · 나의 속도로, 꾸준히</div>
            </aside>
          </div>
        </main>
      </div>
      {planSeed && (
        <PlanForm
          data={data}
          seed={planSeed}
          busy={busy}
          onClose={() => setPlanSeed(null)}
          onSave={async (item, recurring) => {
            await commit((d) =>
              recurring
                ? {
                    ...d,
                    routines: [
                      ...d.routines.filter((r) => r.id !== item.id),
                      item as Routine,
                    ],
                  }
                : {
                    ...d,
                    plans: [
                      ...d.plans.filter((p) => p.id !== item.id),
                      item as Plan,
                    ],
                  },
            );
            toast("계획을 저장했어.");
          }}
          onDelete={
            planSeed.routine || planSeed.id
              ? async () => {
                  await commit((d) =>
                    planSeed.routine
                      ? {
                          ...d,
                          routines: d.routines.filter(
                            (r) => r.id !== planSeed.routine!.id,
                          ),
                          completions: Object.fromEntries(
                            Object.entries(d.completions).filter(
                              ([k]) =>
                                !k.startsWith(`${planSeed.routine!.id}:`),
                            ),
                          ),
                        }
                      : {
                          ...d,
                          plans: d.plans.filter((p) => p.id !== planSeed.id),
                        },
                  );
                  toast("삭제했어.");
                }
              : undefined
          }
        />
      )}{" "}
      {noteSeed !== undefined && (
        <NoteForm
          note={noteSeed || undefined}
          busy={busy}
          onClose={() => setNoteSeed(undefined)}
          onSave={(n) =>
            commit((d) => ({
              ...d,
              notes: [...d.notes.filter((x) => x.id !== n.id), n],
            }))
          }
          onDelete={
            noteSeed
              ? () =>
                  commit((d) => ({
                    ...d,
                    notes: d.notes.filter((x) => x.id !== noteSeed.id),
                  }))
              : undefined
          }
        />
      )}{" "}
      {categories && (
        <CategoryForm
          categories={data.categories}
          busy={busy}
          onClose={() => setCategories(false)}
          onSave={(list) =>
            commit((d) => ({
              ...d,
              categories: list,
              plans: d.plans.map((p) => ({
                ...p,
                categoryId: list.some((c) => c.id === p.categoryId)
                  ? p.categoryId
                  : "",
              })),
              routines: d.routines.map((r) => ({
                ...r,
                categoryId: list.some((c) => c.id === r.categoryId)
                  ? r.categoryId
                  : "",
              })),
            })).then(() => setFilter("all"))
          }
        />
      )}{" "}
      {account && (
        <Modal
          title="나의 스터디룸"
          onClose={() => setAccount(false)}
          busy={busy}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                if (supabase)
                  await rpc("update_planner_profile", {
                    p_name: name.trim(),
                    p_share: profile.share_tasks,
                  });
                else localStorage.setItem("day-to-day-name", name.trim());
                setProfile({ ...profile, display_name: name.trim() });
                setAccount(false);
                toast("이름을 저장했어.");
              } catch (e) {
                toast(message(e));
              }
            }}
          >
            <label>
              친구에게 보이는 이름
              <input
                required
                minLength={1}
                maxLength={40}
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
            </label>
            <p className="hint">
              {supabase
                ? `다른 기기에서도 같은 계정으로 로그인해줘. 친구 코드는 ${profile.friend_code}야.`
                : "로컬 기록은 브라우저 데이터를 삭제하면 사라질 수 있어. 여러 기기에서 이용하려면 계정 연결 설정이 필요해."}
            </p>
            <div className="modal-actions">
              {supabase && (
                <button
                  type="button"
                  className="text-button danger"
                  onClick={async () => {
                    if (
                      journalDirty &&
                      !confirm("저장하지 않은 일지가 있어. 로그아웃할까?")
                    )
                      return;
                    const { error } = await supabase!.auth.signOut();
                    if (error) toast(message(error));
                    else {
                      setAccount(false);
                      setPlanSeed(null);
                      setNoteSeed(undefined);
                    }
                  }}
                >
                  <LogOut size={15} />
                  로그아웃
                </button>
              )}
              <button className="primary">이름 저장</button>
            </div>
          </form>
        </Modal>
      )}
      {friend && (
        <FriendDetails friend={friend} onClose={() => setFriend(null)} />
      )}{" "}
      {toastText && (
        <div className="toast" role="status">
          <span>{toastText}</span>
          <button aria-label="알림 닫기" onClick={() => setToast("")}>
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
