import { useEffect, useRef, useState } from "react";
import { PlanOrigin } from "./Carryover";
import { SortablePlans } from "./SortablePlans";
import { orderedItemsFor } from "./planOrder";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  SlidersHorizontal,
  Repeat2,
  Pencil,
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
  busy,
  onToggle,
  onReorder,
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
  busy: boolean;
  onToggle: (item: DayItem) => void;
  onReorder: (ids: string[]) => Promise<void>;
}) {
  const m = parseDay(month),
    year = m.getFullYear(),
    mo = m.getMonth(),
    days = monthDays(year, mo),
    today = dateKey();
  const selectDay = (day: string) => {
    setDate(day);
    setMonth(day);
  };
  const move = (n: number) => selectDay(dateKey(new Date(year, mo + n, 1, 12)));
  const match = (i: DayItem) => filter === "all" || i.categoryId === filter;
  const entries = days.map((day) => ({
    day,
    list: orderedItemsFor(data, day).filter(match),
  }));
  const selectedItems = orderedItemsFor(data, date).filter(match);
  const monthCount = entries.reduce(
    (count, { day, list }) =>
      count + (parseDay(day).getMonth() === mo ? list.length : 0),
    0,
  );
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
        <div className="segmented" role="group" aria-label="캘린더 보기">
          <button
            className={!dayView ? "selected" : ""}
            aria-pressed={!dayView}
            onClick={() => setDayView(false)}
          >
            월
          </button>
          <button
            className={dayView ? "selected" : ""}
            aria-pressed={dayView}
            onClick={() => setDayView(true)}
          >
            일
          </button>
        </div>
      </div>
      <div className="category-filter" role="group" aria-label="카테고리 필터">
        <button
          className={filter === "all" ? "selected" : ""}
          aria-pressed={filter === "all"}
          onClick={() => setFilter("all")}
        >
          전체
        </button>
        {[...data.categories, { id: "", name: "미분류", color: "#9aa6a1" }].map(
          (c) => (
            <button
              key={c.id}
              className={filter === c.id ? "selected" : ""}
              aria-pressed={filter === c.id}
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
          setDate={selectDay}
          onAdd={onAdd}
          onEdit={onEdit}
          filter={filter}
          embedded
        />
      ) : (
        <>
          <div className="calendar-scroll">
            <div className="weekdays">
              {["일", "월", "화", "수", "목", "금", "토"].map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>
            <div className="calendar-grid">
              {entries.map(({ day, list }) => {
                return (
                  <div
                    key={day}
                    className={`cal-cell ${day === date ? "selected" : ""} ${parseDay(day).getMonth() !== mo ? "outside" : ""}`}
                    onClick={() => selectDay(day)}
                  >
                    <div className="cell-heading">
                      <button
                        className={`day-number ${day === today ? "today" : ""}`}
                        aria-label={`${dateLabel(day)}, 계획 ${list.length}개`}
                        aria-pressed={day === date}
                        aria-current={day === today ? "date" : undefined}
                        onClick={(e) => {
                          e.stopPropagation();
                          selectDay(day);
                        }}
                      >
                        <span>{parseDay(day).getDate()}</span>
                        <span className="mobile-day-count" aria-hidden="true">
                          {list.length > 0 ? `${list.length}개` : ""}
                        </span>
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
                            selectDay(day);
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
                        onClick={(e) => {
                          e.stopPropagation();
                          selectDay(day);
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
            <span>날짜를 선택해 하루의 계획을 확인해 보세요</span>
            <span>
              {mo + 1}월의 계획{" "}
              <strong>{monthCount}개</strong>
            </span>
          </div>
          <section className="calendar-agenda" aria-labelledby="agenda-heading">
            <div className="agenda-heading">
              <div>
                <p className="hint">
                  {date === today ? "오늘의 계획" : "선택한 날의 계획"}
                </p>
                <h3 id="agenda-heading">{dateLabel(date)}</h3>
              </div>
              <button className="outline" onClick={() => onAdd(date)}>
                <Plus size={16} /> 계획 추가
              </button>
            </div>
            <p className="agenda-summary" role="status">
              {filter !== "all" && `${categoryFor(data, filter).name} · `}
              {selectedItems.length}개 중{" "}
              {selectedItems.filter((item) => item.done).length}개 완료
            </p>
            {selectedItems.length ? (
              <SortablePlans
                key={`order:${date}:${filter}`}
                items={selectedItems}
                data={data}
                busy={busy}
                variant="agenda"
                onEdit={onEdit}
                onToggle={onToggle}
                onReorder={onReorder}
              />
            ) : (
              <div className="agenda-empty">
                <p>
                  {filter === "all"
                    ? "아직 계획이 없는 날이에요."
                    : "이 카테고리의 계획이 없어요."}
                </p>
                <button
                  className="text-button"
                  onClick={() => filter === "all" ? onAdd(date) : setFilter("all")}
                >
                  {filter === "all" ? "첫 계획 추가하기" : "전체 계획 보기"}
                </button>
              </div>
            )}
          </section>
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
  const [now, setNow] = useState(() => new Date());
  const isToday = date === dateKey(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const nowLabel = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const scroll = useRef<HTMLDivElement>(null),
    items = itemsFor(data, date).filter(
      (i) => filter === "all" || i.categoryId === filter,
    ),
    allDay = items.filter((i) => !i.start);
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const interval = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  function scrollToNow() {
    const current = new Date();
    setNow(current);
    if (!scroll.current) return;
    scroll.current.scrollTo({
      top: 13 + ((current.getHours() * 60 + current.getMinutes()) * 56) / 60 - scroll.current.clientHeight / 2,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }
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
      <div className="timeline-tools">
        <p className="hint small timeline-tip">시간을 눌러 그 시간에 계획을 추가할 수 있어요.</p>
        {isToday && <button className="text-button" onClick={scrollToNow}>현재 시간으로</button>}
      </div>
      <div className="all-day">
        <small>
          시간 미정 <b>{allDay.length}</b>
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
                <span className="grow">
                  <strong>
                    {i.routineId && <Repeat2 size={12} />} {i.title}
                  </strong>
                  <PlanOrigin plan={i} />
                </span>
                <small>{c.name}</small>
              </button>
            );
          })}
          {!allDay.length && (
            <button className="empty-all-day" onClick={() => onAdd(date)}>
              ＋ 시간 미정 계획 추가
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
            {isToday && (
              <div className="current-time-line" style={{ top: (nowMinutes * 56) / 60 }}
                aria-label={`현재 시간 ${nowLabel}`}>
                <span>{nowLabel}</span>
              </div>
            )}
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
                  title={i.originalDate ? `${i.title} · ${i.originalDate}에서 가져옴` : i.title}
                >
                  <strong>
                    {i.done && "✓ "}
                    {i.title}
                  </strong>
                  <small>
                    {i.start} — {i.end} · {c.name}
                  </small>
                  <PlanOrigin plan={i} />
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
        반복되는 날마다 플랜·캘린더·할 일에 자동으로 표시돼요.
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
        <p className="empty-text">매일 조금씩 하고 싶은 일을 정해 볼까요?</p>
      )}
      <button className="outline dashed full" onClick={onAdd}>
        <Plus size={15} />
        루틴 추가
      </button>
    </section>
  );
}
