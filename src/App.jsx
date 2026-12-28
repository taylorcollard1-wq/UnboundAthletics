import { useState } from "react";
import { ArrowUpRight, Menu, X, Activity, Dumbbell, MoveUpRight, Instagram, ChevronRight, LockKeyhole } from "lucide-react";

const nav = ["The approach", "Training", "Resources"];

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [modal, setModal] = useState("");

  return (
    <main>
      <header className="topbar">
        <a className="wordmark" href="#home" aria-label="Unbound Athletics home">
          <span className="mark">U<span>/</span>A</span><span className="brand-name">UNBOUND<br/>ATHLETICS</span>
        </a>
        <nav className={menuOpen ? "nav open" : "nav"}>
          {nav.map(item => <a key={item} href={`#${item.toLowerCase().replaceAll(" ", "-")}`} onClick={() => setMenuOpen(false)}>{item}</a>)}
          <button className="nav-login" onClick={() => { setModal("login"); setMenuOpen(false); }}>Member login <ArrowUpRight size={15}/></button>
        </nav>
        <button className="mobile-menu" aria-label="Toggle navigation" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X/> : <Menu/>}</button>
      </header>

      <section className="hero" id="home">
        <div className="hero-noise"/>
        <div className="hero-copy">
          <p className="eyebrow"><span className="pulse"/> TRAINING WITHOUT THE TEMPLATE</p>
          <h1>BUILT BY<br/><em>WHAT'S</em><br/>POSSIBLE.</h1>
          <p className="hero-sub">Your body isn't a before picture.<br/>It's a capability you haven't finished discovering.</p>
          <div className="hero-actions">
            <button className="button-primary" onClick={() => setModal("join")}>Find your starting point <ArrowUpRight size={17}/></button>
            <a className="text-link" href="#the-approach">Our approach <span>↓</span></a>
          </div>
        </div>
        <aside className="hero-side"><div className="side-index">01 / 04</div><div className="side-line"/><p>STRENGTH<br/>ISN'T ONE<br/>SHAPE.</p><span className="side-coordinate">EST. TO MOVE YOU FORWARD</span></aside>
        <div className="hero-bottom"><span>UNBOUND ATHLETICS®</span><span>TRAIN FOR YOURSELF — NOT THE MIRROR</span><span>SCROLL TO EXPLORE ↓</span></div>
      </section>

      <section className="manifesto section" id="the-approach">
        <div className="section-tag">[ 01 — THE APPROACH ]</div>
        <div className="manifesto-content"><p className="eyebrow">NO FINISH LINE REQUIRED</p><h2>LESS ABOUT<br/>HOW YOU <span>LOOK.</span><br/>MORE ABOUT<br/>WHAT YOU CAN DO.</h2>
          <div className="manifesto-foot"><p>Training should make your world bigger. More capable. More yours. We build around the person you are, the life you live, and the things you want to be able to do.</p><a href="#training" className="circle-link"><ArrowUpRight/></a></div>
        </div>
      </section>

      <section className="training section" id="training">
        <div className="section-tag">[ 02 — TRAINING ]</div>
        <div className="training-head"><p className="eyebrow">INDIVIDUAL BY DESIGN</p><h2>NO COPY.<br/><em>NO PASTE.</em></h2><p>Real coaching, built around real people. Your goals, your constraints, your progress — not somebody else's blueprint.</p></div>
        <div className="feature-grid">
          <article className="feature"><span className="feature-no">01</span><Dumbbell/><h3>TRAIN WITH INTENTION</h3><p>Individual plans with clear movements, sets, reps, loads, and room to record how it felt.</p></article>
          <article className="feature"><span className="feature-no">02</span><Activity/><h3>TRACK YOUR OWN PROGRESS</h3><p>Strength, measurements, milestones, and the changes that matter to you. No single number tells the whole story.</p></article>
          <article className="feature"><span className="feature-no">03</span><MoveUpRight/><h3>KEEP LEARNING</h3><p>Practical resources and recipes to support the work outside the gym, too.</p></article>
        </div>
      </section>

      <section className="resources section" id="resources">
        <div className="section-tag">[ 03 — RESOURCES ]</div>
        <div className="resource-panel"><div><p className="eyebrow">A PLACE TO START</p><h2>KNOWLEDGE<br/>IS PART OF<br/><em>THE WORK.</em></h2></div><div className="resource-copy"><p>Useful information shouldn't be locked behind a transformation story. Explore training and nutrition resources as you build your next step.</p><button className="button-outline" onClick={() => setModal("join")}>Explore membership <ArrowUpRight size={16}/></button></div><span className="resource-stamp">U/A<br/>FIELD<br/>NOTES</span></div>
      </section>

      <section className="closing"><p className="eyebrow">YOUR BODY. YOUR TERMS.</p><h2>FIND OUT<br/>WHAT YOU'RE<br/><em>CAPABLE OF.</em></h2><button className="button-primary" onClick={() => setModal("join")}>Start here <ArrowUpRight size={17}/></button></section>
      <footer><a className="wordmark" href="#home"><span className="mark">U<span>/</span>A</span><span className="brand-name">UNBOUND<br/>ATHLETICS</span></a><span>BUILT AROUND CAPABILITY.</span><span>© 2026 UNBOUND ATHLETICS</span><a href="https://www.instagram.com/" aria-label="Instagram"><Instagram size={18}/></a></footer>

      {modal && <div className="modal-backdrop" onClick={() => setModal("")}><section className="modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setModal("")}><X/></button><p className="eyebrow">{modal === "login" ? "MEMBER ACCESS" : "YOUR STARTING POINT"}</p><h2>{modal === "login" ? "WELCOME BACK." : "LET'S BEGIN."}</h2><p>{modal === "login" ? "Member sign-in will be connected in the next build phase." : "Membership signup and the intake questionnaire are coming in the next build phase."}</p><div className="modal-note"><LockKeyhole size={16}/> Secure member accounts are not connected yet.</div><button className="button-outline" onClick={() => setModal("")}>Close <ChevronRight size={16}/></button></section></div>}
    </main>
  );
}