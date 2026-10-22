import { useEffect, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  SlidersHorizontal,
  Repeat2,
  Pencil,
  BookOpen,
  ArrowUpRight,
  Check,
} from "lucide-react";
import {
  dateKey,
  dateLabel,
  parseDay,
  shiftDay,
  monthDays,
  itemsFor,
  categoryFor,
  minutes,
  layoutTimed,
  routineLabel,
  type Planner,
  type DayItem,
  type Note,
  type Routine,
} from "./domain";
export function Calendar({
  data,
  date,
  setDate,
  month,
  setMonth,
  filter,
  setFilter,
  onAdd,
  onEdit,
  onCategories,
  dayView,
  setDayView,
}: {
  data: Planner;
  date: string;
  setDate: (s: string) => void;
  month: string;
  setMonth: (s: string) => void;
  filter: string;
  setFilter: (s: string) => void;
  onAdd: (date: string, start?: string) => void;
  onEdit: (item: DayItem) => void;
  onCategories: () => void;
  dayView: boolean;
  setDayView: (b: boolean) => void;
}) {
  const m = parseDay(month),
    year = m.getFullYear(),
    mo = m.getMonth(),
    days = monthDays(year, mo),
    today = dateKey();
  const move = (n: number) => setMonth(dateKey(new Date(year, mo + n, 1, 12)));
  const match = (i: DayItem) => filter === "all" || i.categoryId === filter;
  return (
    <section className="card calendar-card">
      <div className="calendar-top">
        <div className="row">
          <h2>
            {year}. {String(mo + 1).padStart(2, "0")}
          </h2>
          <button
            className="icon"
            aria-label="이전 달"
            onClick={() => move(-1)}
          >
            <ChevronLeft size={16} />
          </button>
          <button className="icon" aria-label="다음 달" onClick={() => move(1)}>
            <ChevronRight size={16} />
          </button>
          <button
            className="outline small"
            onClick={() => {
              setDate(today);
              setMonth(today);
            }}
          >
            오늘
          </button>
        </div>
        <div className="segmented">
          <button
            className={!dayView ? "selected" : ""}
            onClick={() => setDayView(false)}
          >
            월
          </button>
          <button
            className={dayView ? "selected" : ""}
            onClick={() => setDayView(true)}
          >
            일
          </button>
        </div>
      </div>
      <div className="category-filter">
        <button
          className={filter === "all" ? "selected" : ""}
          onClick={() => setFilter("all")}
        >
          전체
        </button>
        {[...data.categories, { id: "", name: "미분류", color: "#9aa6a1" }].map(
          (c) => (
            <button
              key={c.id}
              className={filter === c.id ? "selected" : ""}
              onClick={() => setFilter(c.id)}
            >
              <i style={{ background: c.color }} />
              {c.name}
            </button>
          ),
        )}
        <button className="manage-categories" onClick={onCategories}>
          <Plus size={12} />
          카테고리 관리
        </button>
      </div>
      {dayView ? (
        <Timeline
          data={data}
          date={date}
          setDate={setDate}
          onAdd={onAdd}
          onEdit={onEdit}
          filter={filter}
          embedded
        />
      ) : (
        <>
          <div className="calendar-scroll">
            <div className="weekdays">
              {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>
            <div className="calendar-grid">
              {days.map((day) => {
                const list = itemsFor(data, day).filter(match);
                return (
                  <div
                    key={day}
                    className={`cal-cell ${day === date ? "selected" : ""} ${parseDay(day).getMonth() !== mo ? "outside" : ""}`}
                    onClick={() => setDate(day)}
                  >
                    <div className="cell-heading">
                      <button
                        className={`day-number ${day === today ? "today" : ""}`}
                        aria-label={`${dateLabel(day)}, 계획 ${list.length}개`}
                        onClick={() => setDate(day)}
                      >
                        {parseDay(day).getDate()}
                      </button>
                      <button
                        className="cell-add"
                        aria-label={`${day}에 계획 추가`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onAdd(day);
                        }}
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                    {list.slice(0, 3).map((item) => {
                      const c = categoryFor(data, item.categoryId);
                      return (
                        <button
                          key={item.id}
                          className={`calendar-event ${item.done ? "done" : ""}`}
                          style={{
                            background: `${c.color}38`,
                            borderColor: c.color,
                          }}
                          title={item.title}
                          onClick={(e) => {
                            e.stopPropagation();
                            setDate(day);
                            onEdit(item);
                          }}
                        >
                          {item.routineId && <Repeat2 size={10} />}
                          <span>{item.title}</span>
                        </button>
                      );
                    })}
                    {list.length > 3 && (
                      <button
                        className="more-plans"
                        onClick={() => {
                          setDate(day);
                          setDayView(true);
                        }}
                      >
                        +{list.length - 3}개의 계획
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          <div className="calendar-footer">
            <span>날짜를 선택해 하루의 계획을 확인해봐</span>
            <span>
              {mo + 1}월의 계획{" "}
              <strong>
                {days
                  .filter((d) => parseDay(d).getMonth() === mo)
                  .reduce(
                    (n, d) => n + itemsFor(data, d).filter(match).length,
                    0,
                  )}
                개
              </strong>
            </span>
          </div>
        </>
      )}
    </section>
  );
}
export function Timeline({
  data,
  date,
  setDate,
  onAdd,
  onEdit,
  filter = "all",
  embedded = false,
}: {
  data: Planner;
  date: string;
  setDate: (s: string) => void;
  onAdd: (d: string, start?: string) => void;
  onEdit: (i: DayItem) => void;
  filter?: string;
  embedded?: boolean;
}) {
  const scroll = useRef<HTMLDivElement>(null),
    items = itemsFor(data, date).filter(
      (i) => filter === "all" || i.categoryId === filter,
    ),
    allDay = items.filter((i) => !i.start);
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 7 * 56;
  }, [date]);
  const positions = layoutTimed(items);
  return (
    <section className={`${embedded ? "" : "card "}timeline-card`}>
      <div className="timeline-heading">
        <div className="row">
          <button
            className="icon"
            aria-label="이전 날짜"
            onClick={() => setDate(shiftDay(date, -1))}
          >
            <ChevronLeft size={18} />
          </button>
          <h2>{dateLabel(date)}</h2>
          <button
            className="icon"
            aria-label="다음 날짜"
            onClick={() => setDate(shiftDay(date, 1))}
          >
            <ChevronRight size={18} />
          </button>
        </div>
        <button className="outline" onClick={() => setDate(dateKey())}>
          오늘
        </button>
      </div>
      <p className="hint small timeline-tip">
        시간을 눌러 그 시간에 계획을 추가할 수 있어.
      </p>
      <div className="all-day">
        <small>
          하루 종일 <b>{allDay.length}</b>
        </small>
        <div>
          {allDay.map((i) => {
            const c = categoryFor(data, i.categoryId);
            return (
              <button
                key={i.id}
                className={`all-day-item ${i.done ? "done" : ""}`}
                style={{ background: `${c.color}22`, borderColor: c.color }}
                onClick={() => onEdit(i)}
              >
                <strong>
                  {i.routineId && <Repeat2 size={12} />} {i.title}
                </strong>
                <small>{c.name}</small>
              </button>
            );
          })}
          {!allDay.length && (
            <button className="empty-all-day" onClick={() => onAdd(date)}>
              ＋ 하루 종일 계획 추가
            </button>
          )}
        </div>
      </div>
      <div
        className="timeline-scroll"
        ref={scroll}
        aria-label="시간표, 위아래로 스크롤"
        tabIndex={0}
      >
        <div className="time-grid">
          {Array.from({ length: 24 }, (_, hour) => {
            const value = `${String(hour).padStart(2, "0")}:00`;
            return (
              <button
                className="time-row"
                key={hour}
                onClick={() => onAdd(date, value)}
                aria-label={`${value}에 계획 추가`}
              >
                <span>{value}</span>
                <i />
              </button>
            );
          })}
          <div className="time-events">
            {positions.map(({ item: i, column, columns }) => {
              const c = categoryFor(data, i.categoryId);
              return (
                <button
                  key={i.id}
                  className={`time-event ${i.done ? "done" : ""}`}
                  style={{
                    top: (minutes(i.start) * 56) / 60,
                    height: Math.max(
                      27,
                      ((minutes(i.end) - minutes(i.start)) * 56) / 60,
                    ),
                    left: `calc(${(column / columns) * 100}% + 3px)`,
                    width: `calc(${100 / columns}% - 6px)`,
                    background: `${c.color}33`,
                    borderColor: c.color,
                  }}
                  onClick={() => onEdit(i)}
                >
                  <strong>
                    {i.done && "✓ "}
                    {i.title}
                  </strong>
                  <small>
                    {i.start} — {i.end} · {c.name}
                  </small>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
export function Routines({
  data,
  date,
  onEdit,
  onAdd,
  onToggle,
  busy,
}: {
  data: Planner;
  date: string;
  onEdit: (r: Routine) => void;
  onAdd: () => void;
  onToggle: (i: DayItem) => void;
  busy: boolean;
}) {
  const todayItems = itemsFor(data, date);
  return (
    <section className="card routines-card">
      <div className="row between">
        <h3>꾸준히 쌓는 나의 루틴</h3>
        <span className="badge">{data.routines.length}</span>
      </div>
      <p className="hint">
        반복되는 날마다 플랜·캘린더·할 일에 자동으로 표시돼.
      </p>
      {data.routines.map((r) => {
        const item = todayItems.find((i) => i.routineId === r.id),
          c = categoryFor(data, r.categoryId);
        return (
          <div className="routine-row" key={r.id}>
            <button
              className={`check ${item?.done ? "checked" : ""}`}
              aria-label={`${r.title} 완료 상태 변경`}
              disabled={!item || busy}
              onClick={() => item && onToggle(item)}
            >
              {item?.done && <Check size={13} />}
            </button>
            <button className="routine-text" onClick={() => onEdit(r)}>
              <strong>{r.title}</strong>
              <small>
                <i style={{ background: c.color }} />
                {routineLabel(r)}
                {r.start && ` · ${r.start}–${r.end}`}
              </small>
            </button>
            <button
              className="icon"
              onClick={() => onEdit(r)}
              aria-label={`${r.title} 루틴 수정`}
            >
              <Pencil size={15} />
            </button>
          </div>
        );
      })}
      {!data.routines.length && (
        <p className="empty-text">매일 조금씩 하고 싶은 일을 정해볼까?</p>
      )}
      <button className="outline dashed full" onClick={onAdd}>
        <Plus size={15} />
        루틴 추가
      </button>
    </section>
  );
}
export function Notes({
  data,
  onAdd,
  onEdit,
  onToggle,
  onPlan,
  busy,
}: {
  data: Planner;
  onAdd: () => void;
  onEdit: (n: Note) => void;
  onToggle: (n: Note) => void;
  onPlan: (n: Note) => void;
  busy: boolean;
}) {
  const notes = data.notes
    .slice()
    .sort(
      (a, b) =>
        Number(a.done) - Number(b.done) ||
        (a.deadline || "9999").localeCompare(b.deadline || "9999") ||
        b.createdAt.localeCompare(a.createdAt),
    );
  return (
    <section className="card notes-card">
      <div className="row between">
        <div>
          <div className="eyebrow">KEEP IN MIND</div>
          <h2>
            기억해둘 일 <span className="count">{notes.length}</span>
          </h2>
        </div>
        <span className="badge">나만 보기</span>
      </div>
      <p className="hint">
        메모만 가볍게 남겨도 좋아.
        <br />
        마감일이 있는 일은 날짜순으로, 날짜 없는 메모는 아래에 모아뒀어.
      </p>
      {!notes.length ? (
        <div className="empty">
          <BookOpen size={34} />
          <h3>머릿속에 두던 생각, 여기에.</h3>
          <p>
            기억할 내용을 적어봐.
            <br />
            마감일은 필요할 때만 넣으면 돼.
          </p>
          <button className="primary" onClick={onAdd}>
            <Plus size={16} />
            기억할 일 추가
          </button>
        </div>
      ) : (
        notes.map((n) => (
          <article className={`note-row ${n.done ? "done" : ""}`} key={n.id}>
            <button
              className={`check ${n.done ? "checked" : ""}`}
              aria-label={`${n.title} 완료 상태 변경`}
              disabled={busy}
              onClick={() => onToggle(n)}
            >
              {n.done && <Check size={13} />}
            </button>
            <div className="grow">
              <button className="note-title" onClick={() => onEdit(n)}>
                {n.title}
              </button>
              {n.deadline ? (
                <span
                  className={`deadline ${n.deadline < dateKey() && !n.done ? "overdue" : ""}`}
                >
                  {dateLabel(n.deadline)} 마감
                </span>
              ) : (
                <small className="muted">날짜 없는 메모</small>
              )}
              {n.body && <p className="note-body">{n.body}</p>}
              <button className="text-button" onClick={() => onPlan(n)}>
                계획에 담기 <ArrowUpRight size={14} />
              </button>
            </div>
            <button
              className="icon"
              aria-label={`${n.title} 수정`}
              onClick={() => onEdit(n)}
            >
              <Pencil size={16} />
            </button>
          </article>
        ))
      )}
    </section>
  );
}
