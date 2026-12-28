import { useState } from "react";
import { ArrowLeft, Plus, Search, Users, CalendarDays, Dumbbell, ChevronRight, Save, Eye, Send, MoreHorizontal } from "lucide-react";

const clients = [
  { id: 1, name: "Maya R.", goal: "Build strength", status: "On track", initials: "MR", color: "rose", last: "Today" },
  { id: 2, name: "Jordan K.", goal: "First pull-up", status: "Needs review", initials: "JK", color: "olive", last: "Yesterday" },
  { id: 3, name: "Alex T.", goal: "Improve conditioning", status: "On track", initials: "AT", color: "plum", last: "Dec 26" }
];
const week = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const seed = [
  { name: "Goblet squat", sets: "3", reps: "10", weight: "25", unit: "lb", rest: "60" },
  { name: "Romanian deadlift", sets: "3", reps: "10", weight: "35", unit: "lb", rest: "90" },
  { name: "Reverse lunge", sets: "3", reps: "8 / side", weight: "Bodyweight", unit: "", rest: "60" }
];

export default function TrainerPreview({ onBack }) {
  const [clientId, setClientId] = useState(1);
  const [day, setDay] = useState("Monday");
  const [plans, setPlans] = useState({ Monday: seed, Tuesday: [], Wednesday: [], Thursday: [], Friday: [], Saturday: [], Sunday: [] });
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const client = clients.find(item => item.id === clientId);
  const exercises = plans[day] || [];
  function update(index, key, value) {
    setPlans(current => ({ ...current, [day]: current[day].map((item, i) => i === index ? { ...item, [key]: value } : item) }));
    setNotice("Unsaved changes");
  }
  function addExercise() {
    setPlans(current => ({ ...current, [day]: [...current[day], { name: "New exercise", sets: "3", reps: "10", weight: "", unit: "lb", rest: "60" }] }));
    setNotice("Unsaved changes");
  }
  return <main className="trainer-shell">
    <header className="trainer-top"><button className="trainer-back" onClick={onBack}><ArrowLeft size={16}/> Back to site</button><div className="trainer-brand"><b>U/A</b><span>COACH WORKSPACE</span></div><span className="trainer-demo">DEMO PREVIEW · SAMPLE DATA</span></header>
    <div className="trainer-layout">
      <aside className="trainer-sidebar"><p className="trainer-eyebrow">WORKSPACE</p><button className="trainer-side-active"><CalendarDays size={17}/> Overview</button><button><Users size={17}/> My clients <span>3</span></button><button><Dumbbell size={17}/> Workout plans</button><div className="trainer-side-bottom"><div className="trainer-avatar">CO</div><div><b>Coach Olivia</b><small>Trainer account · Demo</small></div><MoreHorizontal size={18}/></div></aside>
      <section className="trainer-main">
        <div className="trainer-heading"><div><p className="trainer-eyebrow">MONDAY, DECEMBER 28</p><h1>COACHING<br/><em>WITHOUT LIMITS.</em></h1><p>Your coaching workspace. Built around the people, not the template.</p></div><div className="trainer-heading-mark">U<span>/</span>A</div></div>
        <div className="trainer-stats"><article><span>ACTIVE CLIENTS</span><strong>03</strong><small>Across your roster</small></article><article><span>PLANS IN PROGRESS</span><strong>02</strong><small>Ready for review</small></article><article><span>NEEDS ATTENTION</span><strong>01</strong><small>Client check-in</small></article></div>
        <div className="trainer-content-grid">
          <section className="trainer-panel trainer-clients"><div className="trainer-panel-head"><div><p className="trainer-eyebrow">YOUR PEOPLE</p><h2>CLIENTS <em>/ 03</em></h2></div><button className="trainer-icon-button" aria-label="Add client"><Plus size={17}/></button></div>
            <label className="trainer-search"><Search size={15}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Find a client"/></label>
            {clients.filter(c => c.name.toLowerCase().includes(search.toLowerCase())).map(c => <button key={c.id} className={clientId === c.id ? "trainer-client selected" : "trainer-client"} onClick={() => setClientId(c.id)}><span className={`trainer-avatar ${c.color}`}>{c.initials}</span><span className="trainer-client-info"><b>{c.name}</b><small>{c.goal}</small></span><span className={c.status === "On track" ? "trainer-status" : "trainer-status attention"}>{c.status}</span><ChevronRight size={15}/></button>)}
          </section>
          <section className="trainer-panel trainer-builder"><div className="trainer-panel-head"><div><p className="trainer-eyebrow">INDIVIDUAL PROGRAMMING</p><h2>WEEKLY <em>BUILDER.</em></h2></div><span className="trainer-draft">DRAFT</span></div>
            <div className="trainer-selected-client"><span className={`trainer-avatar ${client.color}`}>{client.initials}</span><div><small>BUILDING A PLAN FOR</small><b>{client.name}</b></div></div>
            <div className="trainer-days">{week.map((d,i) => <button key={d} className={day === d ? "active" : ""} onClick={() => setDay(d)}><small>{d.slice(0,3).toUpperCase()}</small><b>{i+1}</b><i>{plans[d]?.length ? "•" : ""}</i></button>)}</div>
            <div className="trainer-day-heading"><div><p className="trainer-eyebrow">SESSION / {day.toUpperCase()}</p><h3>{day} <span>training</span></h3></div><button className="trainer-add" onClick={addExercise}><Plus size={14}/> Add exercise</button></div>
            {exercises.length ? <div className="trainer-exercises">{exercises.map((ex,i) => <article className="trainer-exercise" key={i}><div className="trainer-exercise-title"><span>{String(i+1).padStart(2,"0")}</span><input aria-label="Exercise name" value={ex.name} onChange={e => update(i,"name",e.target.value)}/><button onClick={() => {setPlans(current=>({...current,[day]:current[day].filter((_,j)=>j!==i)}));setNotice("Unsaved changes");}}>×</button></div><div className="trainer-fields"><label>SETS<input value={ex.sets} onChange={e=>update(i,"sets",e.target.value)}/></label><label>REPS<input value={ex.reps} onChange={e=>update(i,"reps",e.target.value)}/></label><label>LOAD<input value={ex.weight} onChange={e=>update(i,"weight",e.target.value)}/></label><label>REST (SEC)<input value={ex.rest} onChange={e=>update(i,"rest",e.target.value)}/></label></div></article>)}</div> : <div className="trainer-empty"><Dumbbell size={24}/><b>No exercises planned for {day}.</b><span>Add movements to build this session.</span></div>}
            <div className="trainer-builder-actions"><span>{notice || "Changes are local to this demo preview."}</span><button onClick={() => setNotice("Demo plan saved in this preview.")}><Save size={15}/> Save draft</button><button className="publish" onClick={() => setNotice("Demo only — publishing is not connected yet.")}><Send size={14}/> Publish plan</button></div>
          </section>
        </div>
        <p className="trainer-footnote"><Eye size={14}/> This is an interactive visual preview with sample clients. No real client records are shown or changed; saving and publishing are demo-only.</p>
      </section>
    </div>
  </main>;
}
