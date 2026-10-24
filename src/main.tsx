import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";
import "./ui-polish.css";
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: boolean }
> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <div className="login-screen">
        <div className="card">
          <h2>화면을 불러오지 못했어요.</h2>
          <p>새로고침해서 다시 연결해 주세요. 저장된 기록은 삭제하지 않아요.</p>
          <button className="primary" onClick={() => location.reload()}>
            다시 열기
          </button>
        </div>
      </div>
    ) : (
      this.props.children
    );
  }
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
