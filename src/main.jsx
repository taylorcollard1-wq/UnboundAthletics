import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";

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
        <main style={{ minHeight: "100vh", background: "#11120f", color: "#e8e8df", padding: "48px 7vw", fontFamily: "Arial, sans-serif" }}>
          <p style={{ color: "#c4ef42", letterSpacing: "2px", fontSize: 12 }}>UNBOUND ATHLETICS / STARTUP DIAGNOSTIC</p>
          <h1 style={{ fontSize: "clamp(32px, 7vw, 58px)" }}>The app hit an error.</h1>
          <p style={{ maxWidth: 680, lineHeight: 1.6, color: "#c5c7bc" }}>The website loaded, but part of the app failed while starting. This diagnostic helps us identify the cause.</p>
          <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", background: "#20221b", border: "1px solid #55594a", padding: 18, color: "#ffb8ad", maxWidth: 900 }}>{String(this.state.error?.stack || this.state.error?.message || this.state.error)}</pre>
          <button onClick={() => window.location.reload()} style={{ background: "#c4ef42", color: "#11120f", border: 0, padding: "14px 18px", fontWeight: 700 }}>Reload app</button>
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
        <App />
      </StartupErrorBoundary>
    </React.StrictMode>
  );
}
