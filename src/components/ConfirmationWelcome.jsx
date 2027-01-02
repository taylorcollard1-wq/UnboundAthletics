import { useEffect } from "react";

export default function ConfirmationWelcome({ onContinue }) {
  useEffect(() => {
    const timeout = window.setTimeout(onContinue, 6500);
    return () => window.clearTimeout(timeout);
  }, [onContinue]);

  return (
    <main
      className="email-confirmation-welcome"
      aria-label="Email confirmed"
      style={{
        minHeight: "100svh",
        display: "grid",
        placeItems: "center",
        padding: "24px",
        boxSizing: "border-box",
        background: "radial-gradient(ellipse at 50% 45%, rgba(116,45,165,.28), transparent 58%), #100d13",
        color: "#f3eaf7",
        textAlign: "center"
      }}
    >
      <section style={{ width: "min(100%, 560px)" }}>
        <img
          src="/confirmation-welcome.jpg"
          alt="Unbound Athletics handwritten welcome note on torn notebook paper, surrounded by purple graffiti artwork"
          style={{ display: "block", width: "100%", height: "auto", maxHeight: "78svh", objectFit: "contain", filter: "drop-shadow(0 0 24px rgba(155,75,210,.4))" }}
          onError={(event) => { event.currentTarget.style.display = "none"; }}
        />
        <p style={{ margin: "18px 0 12px", color: "#d8c0e8", fontSize: 13, letterSpacing: "2px" }}>
          YOUR EMAIL IS CONFIRMED.
        </p>
        <button
          type="button"
          onClick={onContinue}
          style={{ border: "1px solid #b77ad8", borderRadius: 4, padding: "13px 20px", background: "#522b6b", color: "#fff", fontWeight: 800, letterSpacing: "1.5px", cursor: "pointer", boxShadow: "0 0 18px rgba(164,91,210,.45)" }}
        >
          CONTINUE TO UNBOUND
        </button>
      </section>
    </main>
  );
}
