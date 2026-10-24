import { useEffect, useState } from "react";
import { CalendarCheck } from "lucide-react";
import { getLoginProviders, message, supabase } from "./api";

function loginMessage(error: unknown) {
  const code = (error as { code?: string })?.code;
  if (code === "email_address_not_authorized")
    return "아직 이 이메일로 로그인 메일을 보낼 수 없어요. 서비스의 이메일 발송 설정이 필요해요.";
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit")
    return "로그인 요청이 많아 잠시 쉬고 있어요. 잠시 후 다시 시도해 주세요.";
  return message(error);
}

export function Login() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [providers, setProviders] = useState<Awaited<ReturnType<typeof getLoginProviders>> | null>(null);
  const [providerError, setProviderError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    let active = true;
    setProviders(null);
    setProviderError("");
    getLoginProviders(controller.signal)
      .then((result) => { if (active) setProviders(result); })
      .catch(() => {
        if (active) setProviderError("로그인 정보를 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.");
      })
      .finally(() => clearTimeout(timeout));
    return () => { active = false; clearTimeout(timeout); controller.abort(); };
  }, [attempt]);

  async function googleLogin() {
    setBusy(true);
    setNotice("");
    try {
      // Recheck before leaving the app: OAuth otherwise redirects even for disabled providers.
      const latest = await getLoginProviders();
      setProviders(latest);
      if (!latest.google) {
        setNotice("Google 로그인은 아직 준비 중이에요. 설정이 완료되면 사용할 수 있어요.");
        return;
      }
      const { data, error } = await supabase!.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin, skipBrowserRedirect: true },
      });
      if (error) throw error;
      if (!data.url) throw Error("로그인을 시작하지 못했어요. 다시 시도해 주세요.");
      window.location.assign(data.url);
    } catch (error) {
      setNotice(loginMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-screen">
      <div className="login-card">
        <CalendarCheck className="login-icon" size={46} />
        <div className="wordmark">day to day</div>
        <p>조금 더 나다운 하루.</p>
        <h1>나의 하루가 모이는 곳.</h1>
        <p className="hint">
          계획부터 실천까지, 차곡차곡 쌓이는 나의 기록.<br />
          로그인하고 어디서든 이어가 보세요.
        </p>
        <button className="primary full" disabled={busy || !providers?.google} onClick={() => void googleLogin()}>
          {providers?.google ? "Google 계정으로 시작하기" : providers ? "Google 로그인 준비 중" : providerError ? "Google 로그인 확인 필요" : "로그인 확인 중…"}
        </button>
        {(providerError || (providers && !providers.google)) && (
          <div className="hint" role="status">
            <p>{providerError || "Google 로그인은 아직 준비 중이에요. 설정이 완료되면 사용할 수 있어요."}</p>
            <button className="text-button" disabled={busy} onClick={() => setAttempt((n) => n + 1)}>
              로그인 상태 다시 확인
            </button>
          </div>
        )}
        {providers?.email && (
          <>
            {providers.google && <div className="divider">또는</div>}
            <form onSubmit={async (event) => {
              event.preventDefault();
              setBusy(true);
              setNotice("");
              try {
                const { error } = await supabase!.auth.signInWithOtp({
                  email: email.trim(),
                  options: { emailRedirectTo: window.location.origin },
                });
                if (error) throw error;
                setNotice("이메일로 로그인 링크를 보냈어요. 메일함을 확인해 주세요.");
              } catch (error) {
                setNotice(loginMessage(error));
              } finally {
                setBusy(false);
              }
            }}>
              <label>이메일 주소
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" />
              </label>
              <button className="outline full" disabled={busy}>이메일로 로그인 링크 받기</button>
            </form>
          </>
        )}
        {notice && <p role="status" className="hint">{notice}</p>}
        <p className="tiny muted">일지는 나만 볼 수 있어요.</p>
      </div>
    </div>
  );
}
