import { useEffect, useState } from "react";

export default function ConfirmationWelcome({ onContinue }) {
  const [artworkUnavailable, setArtworkUnavailable] = useState(false);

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
        padding: "16px",
        boxSizing: "border-box",
        background: "#100d13",
        color: "#f3eaf7",
        textAlign: "center"
      }}
    >
      <section style={{ width: "min(100%, 560px)" }}>
        {!artworkUnavailable ? (
          <img
            src="/confirmation-welcome.webp"
            alt="Unbound Athletics welcome note on torn notebook paper, surrounded by purple graffiti, crowns, and skull artwork. The note welcomes the member and confirms their email."
            style={{
              display: "block",
              width: "100%",
              height: "auto",
              maxHeight: "calc(100svh - 32px)",
              objectFit: "contain",
              filter: "drop-shadow(0 0 24px rgba(155,75,210,.4))"
            }}
            onError={() => setArtworkUnavailable(true)}
          />
        ) : (
          <div role="status" style={{ padding: "28px 18px", border: "1px dashed #8e5aa8", color: "#d8c0e8", lineHeight: 1.6 }}>
            Your email is confirmed. Welcome to Unbound Athletics.
            <button
              type="button"
              onClick={onContinue}
              style={{ display: "block", margin: "18px auto 0", border: "1px solid #b77ad8", borderRadius: 4, padding: "13px 20px", background: "#522b6b", color: "#fff", fontWeight: 800, cursor: "pointer" }}
            >
              CONTINUE TO UNBOUND
            </button>
          </div>
        )}
        <span style={{ position: "absolute", width: 1, height: 1, padding: 0, margin: -1, overflow: "hidden", clip: "rect(0, 0, 0, 0)", whiteSpace: "nowrap", border: 0 }}>
          Your email has been confirmed. You will be taken to Unbound Athletics automatically.
        </span>
      </section>
    </main>
  );
}
