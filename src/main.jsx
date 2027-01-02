import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";

// Best-effort privacy cover for browser/PWA backgrounding. Browsers do not
// expose a reliable screenshot event, so this is not screenshot prevention.
function PrivacyShield() {
  const [covered, setCovered] = React.useState(false);
  React.useEffect(() => {
    const cover = () => setCovered(true);
    const reveal = () => {
      if (document.visibilityState === "visible" && document.hasFocus()) setCovered(false);
    };
    const visibilityChange = () => {
      if (document.visibilityState === "hidden") cover();
      else reveal();
    };
    document.addEventListener("visibilitychange", visibilityChange);
    window.addEventListener("blur", cover);
    window.addEventListener("focus", reveal);
    window.addEventListener("pageshow", reveal);
    return () => {
      document.removeEventListener("visibilitychange", visibilityChange);
      window.removeEventListener("blur", cover);
      window.removeEventListener("focus", reveal);
      window.removeEventListener("pageshow", reveal);
    };
  }, []);

  return (
    <>
      <style>{`
        @media print {
          html, body, #root { visibility: hidden !important; }
          body::after {
            content: "UNBOUND ATHLETICS — PRIVATE CONTENT";
            visibility: visible !important; display: block; position: fixed;
            inset: 40vh 0 auto; text-align: center; color: #e8e8df;
            background: #101014; padding: 32px; font: 700 18px Arial, sans-serif;
          }
        }
      `}</style>
      {covered && (
        <div role="status" aria-live="polite" style={{
          position: "fixed", inset: 0, zIndex: 2147483647,
          display: "grid", placeItems: "center", padding: 24,
          background: "#101014", color: "#e8e8df", textAlign: "center"
        }}>
          <div>
            <div style={{ color: "#d8c8ff", fontSize: 12, letterSpacing: 3, marginBottom: 12 }}>UNBOUND ATHLETICS</div>
            <strong style={{ fontSize: 20 }}>Private content protected</strong>
            <p style={{ color: "#a5a79c", lineHeight: 1.6, maxWidth: 320 }}>Return to the app to reveal your content.</p>
          </div>
        </div>
      )}
    </>
  );
}

class StartupErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    console.error("Unbound Athletics startup error:", error, info);
  }
  render() {
    if (this.state.error) {
      return (
        <main style={{ minHeight: "100vh", background: "#101014", color: "#e8e8df", padding: "48px 7vw", fontFamily: "Arial, sans-serif" }}>
          <p style={{ color: "#c75b72", letterSpacing: "2px", fontSize: 12 }}>UNBOUND ATHLETICS / STARTUP DIAGNOSTIC</p>
          <h1 style={{ fontSize: "clamp(32px, 7vw, 58px)" }}>The app hit an error.</h1>
          <p style={{ maxWidth: 680, lineHeight: 1.6, color: "#c5c7bc" }}>The website loaded, but part of the app failed while starting. This diagnostic helps us identify the cause.</p>
          <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", background: "#1d1a20", border: "1px solid #55594a", padding: 18, color: "#ffb8ad", maxWidth: 900 }}>{String(this.state.error?.stack || this.state.error?.message || this.state.error)}</pre>
          <button onClick={() => window.location.reload()} style={{ background: "#c75b72", color: "#101014", border: 0, padding: "14px 18px", fontWeight: 700 }}>Reload app</button>
        </main>
      );
    }
    return this.props.children;
  }
}

const rootElement = document.getElementById("root");
if (rootElement) {
  createRoot(rootElement).render(
    <React.StrictMode>
      <StartupErrorBoundary>
        <>
          <App />
          <PrivacyShield />
        </>
      </StartupErrorBoundary>
    </React.StrictMode>
  );
}
