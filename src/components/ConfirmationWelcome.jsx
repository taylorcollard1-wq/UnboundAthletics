import { useState } from "react";

const welcomeArtwork = `${import.meta.env.BASE_URL}confirmation-welcome.jpg?v=4`;

export default function ConfirmationWelcome({ onContinue }) {
  const [artworkUnavailable, setArtworkUnavailable] = useState(false);
  return (
    <main className="email-confirmation-welcome" aria-label="Welcome to Unbound Athletics" style={{ minHeight: "100svh", display: "grid", placeItems: "center", padding: "16px", boxSizing: "border-box", background: "#100d13", color: "#f3eaf7", textAlign: "center" }}>
      <section style={{ width: "min(100%, 560px)", display: "grid", gap: "14px", justifyItems: "center" }}>
        {!artworkUnavailable ? <img src={welcomeArtwork} alt="Unbound Athletics welcome letter and purple graffiti artwork." style={{ display: "block", width: "100%", height: "auto", maxHeight: "calc(100svh - 100px)", objectFit: "contain", filter: "drop-shadow(0 0 24px rgba(155,75,210,.4))" }} onError={() => setArtworkUnavailable(true)} /> : <p role="status" style={{ padding: "28px 18px", border: "1px dashed #8e5aa8", color: "#d8c0e8", lineHeight: 1.6 }}>Welcome to Unbound Athletics. We're glad you're here.</p>}
        <button type="button" onClick={onContinue} style={{ border: "1px solid #b77ad8", borderRadius: "4px", padding: "13px 24px", background: "#522b6b", color: "#fff", fontWeight: 800, letterSpacing: ".08em", cursor: "pointer", boxShadow: "0 0 18px rgba(155,75,210,.35)" }}>ENTER UNBOUND</button>
      </section>
    </main>
  );
}
