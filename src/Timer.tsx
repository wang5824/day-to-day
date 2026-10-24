import { useEffect, useRef, useState } from "react";
import { Clock, Play, Pause, RotateCcw, Bell } from "lucide-react";
import { Modal } from "./Forms";
type TimerState = {
  seconds: number;
  remaining: number;
  deadline: number | null;
  notify: boolean;
};
function initial(key: string): TimerState {
  try {
    const s = JSON.parse(localStorage.getItem(key) || "null");
    if (
      s &&
      Number.isFinite(s.seconds) &&
      s.seconds >= 60 &&
      s.seconds <= 86340
    )
      return s;
  } catch {}
  return { seconds: 1500, remaining: 1500, deadline: null, notify: false };
}
export function FocusTimer({
  userId,
  onMessage,
}: {
  userId: string;
  onMessage: (s: string) => void;
}) {
  const key = `day-to-day-timer-${userId}`;
  const [state, setState] = useState(() => initial(key)),
    [now, setNow] = useState(Date.now()),
    [settings, setSettings] = useState(false);
  const [hours, setHours] = useState(0),
    [mins, setMins] = useState(25),
    audioRef = useRef<AudioContext | null>(null);
  const left = state.deadline
    ? Math.max(0, Math.ceil((state.deadline - now) / 1000))
    : state.remaining;
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(state));
  }, [state, key]);
  useEffect(() => {
    if (!state.deadline) return;
    const tick = () => setNow(Date.now());
    const id = setInterval(tick, 300);
    window.addEventListener("focus", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [state.deadline]);
  useEffect(() => {
    if (state.deadline && left === 0) {
      setState((s) => ({ ...s, deadline: null, remaining: 0 }));
      onMessage("집중 시간이 끝났어요. 잠깐 쉬어가셔도 좋아요!");
      try {
        const ctx = audioRef.current;
        if (ctx) {
          const osc = ctx.createOscillator(),
            gain = ctx.createGain();
          osc.connect(gain);
          gain.connect(ctx.destination);
          gain.gain.setValueAtTime(0.1, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
          osc.frequency.value = 660;
          osc.start();
          osc.stop(ctx.currentTime + 0.8);
        }
        if (
          state.notify &&
          "Notification" in window &&
          Notification.permission === "granted"
        )
          new Notification("day to day · 집중 완료", {
            body: "수고하셨어요. 잠깐 쉬어가셔도 좋아요!",
          });
      } catch {}
    }
  }, [left, state.deadline]);
  const shown = [
    ...(left >= 3600 ? [Math.floor(left / 3600)] : []),
    Math.floor((left % 3600) / 60),
    left % 60,
  ]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  return (
    <section className="focus-card">
      <div className="row between">
        <small>나를 위한 집중시간</small>
        <Clock size={15} />
      </div>
      <h3>지금, 하나에만 집중.</h3>
      <div role="timer" aria-label="남은 집중시간" className="timer-digits">
        {shown}
      </div>
      <button
        className="timer-config"
        onClick={() => {
          setHours(Math.floor(state.seconds / 3600));
          setMins((state.seconds % 3600) / 60);
          setSettings(true);
        }}
        aria-label="집중시간 설정"
      >
        {Math.floor(state.seconds / 3600)}시간 {(state.seconds % 3600) / 60}분{" "}
        <span>설정</span>
      </button>
      <div className="row">
        <button
          className="primary grow"
          onClick={() => {
            if (state.deadline)
              setState((s) => ({ ...s, deadline: null, remaining: left }));
            else {
              try {
                audioRef.current ??= new AudioContext();
                void audioRef.current.resume();
              } catch {}
              const next = left || state.seconds;
              setNow(Date.now());
              setState((s) => ({
                ...s,
                remaining: next,
                deadline: Date.now() + next * 1000,
              }));
            }
          }}
        >
          {state.deadline ? <Pause size={16} /> : <Play size={16} />}{" "}
          {state.deadline
            ? "잠시 멈춤"
            : left === 0
              ? "다시 집중하기"
              : "집중 시작"}
        </button>
        <button
          className="outline"
          aria-label="설정한 시간으로 초기화"
          onClick={() =>
            setState((s) => ({ ...s, deadline: null, remaining: s.seconds }))
          }
        >
          <RotateCcw size={16} />
        </button>
      </div>
      <button
        className="text-button notify"
        onClick={async () => {
          if (state.notify) {
            setState((s) => ({ ...s, notify: false }));
            return;
          }
          if (!("Notification" in window)) {
            onMessage("이 브라우저는 알림을 지원하지 않아요.");
            return;
          }
          const permission = await Notification.requestPermission();
          setState((s) => ({ ...s, notify: permission === "granted" }));
          if (permission !== "granted")
            onMessage("주소창의 사이트 설정에서 알림을 허용해 주세요.");
        }}
      >
        <Bell size={13} />
        {state.notify ? "종료 알림 끄기" : "종료 알림 켜기"}
      </button>
      <p className="hint tiny">브라우저가 열려 있을 때 알림을 받을 수 있어요.</p>
      {settings && (
        <Modal title="나를 위한 집중시간" onClose={() => setSettings(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const seconds = (hours * 60 + mins) * 60;
              if (seconds < 60 || seconds > 86340) {
                onMessage("1분부터 23시간 59분까지 설정할 수 있어요.");
                return;
              }
              setState((s) => ({
                ...s,
                seconds,
                remaining: seconds,
                deadline: null,
              }));
              setSettings(false);
            }}
          >
            <div className="form-row">
              <label>
                시간
                <input
                  type="number"
                  min={0}
                  max={23}
                  required
                  value={hours}
                  onChange={(e) => setHours(Number(e.target.value))}
                />
              </label>
              <span>—</span>
              <label>
                분
                <input
                  type="number"
                  min={0}
                  max={59}
                  required
                  value={mins}
                  onChange={(e) => setMins(Number(e.target.value))}
                />
              </label>
            </div>
            <p className="hint">적용하면 타이머가 설정한 시간으로 초기화돼요.</p>
            <button className="primary full">시간 적용</button>
          </form>
        </Modal>
      )}
    </section>
  );
}
