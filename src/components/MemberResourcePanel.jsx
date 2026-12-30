import { useEffect, useState } from "react";
import { BookOpen, ChefHat, PlayCircle, LoaderCircle, LockKeyhole } from "lucide-react";
import { supabase } from "../lib/supabase.js";

function RecipeLockerPreview({ onUpgrade = () => {} }) {
  return <section className="member-locked-feature member-recipe-lock">
    <div className="member-locked-preview">
      <span className="member-lock-mark"><LockKeyhole size={18}/></span>
      <p className="eyebrow">RECIPES / YOUR LOCKER · LOCKED</p>
      <h3>FUEL YOUR POTENTIAL.</h3>
      <p>Good food. Real ingredients. Recipes that work with your goals and your lifestyle.</p>
      <div className="member-recipe-mock">
        <div className="member-recipe-mock-photo"><ChefHat size={32}/><span>TRAINER-CREATED RECIPES</span></div>
        <div className="member-recipe-mock-details"><b>THE RECIPE LOCKER</b><span>Written recipes · Cooking videos</span><i/><i/></div>
      </div>
    </div>
    <div className="member-locked-copy"><span>MEMBERSHIP FEATURE</span><h4>Fuel your potential.</h4><p>Explore trainer-created recipes, step-by-step cooking videos, written instructions, and nutrition information when your coaching membership is active.</p><button className="button-primary" onClick={onUpgrade}>View membership options</button></div>
  </section>;
}

export default function MemberResourcePanel({ category = "resources", isPaid = false, onUpgrade = () => {} }) {
  const [items, setItems] = useState([]);
  const [urls, setUrls] = useState({});
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (category === "recipe" && !isPaid) {
      setItems([]);
      setBusy(false);
      return;
    }
    let alive = true;
    (async () => {
      try {
        const result = await supabase.rpc("get_member_resources");
        if (result.error) throw result.error;
        const rows = (result.data || []).filter(row => category === "recipe" ? row.category === "recipe" : row.category !== "recipe");
        if (!alive) return;
        setItems(rows);
        const pairs = await Promise.all(rows.filter(row => row.media_storage_path).map(async row => {
          const signed = await supabase.storage.from("resource-library").createSignedUrl(row.media_storage_path, 3600);
          return [row.id, signed.error ? null : signed.data?.signedUrl];
        }));
        if (!alive) return;
        setUrls(Object.fromEntries(pairs.filter(([, url]) => url)));
      } catch (e) {
        if (alive) setError(e?.message || "Could not load resources.");
      } finally {
        if (alive) setBusy(false);
      }
    })();
    return () => { alive = false; };
  }, [category, isPaid]);

  if (category === "recipe" && !isPaid) return <RecipeLockerPreview onUpgrade={onUpgrade}/>;

  return <section className="member-resources">
    <p className="eyebrow">{category === "recipe" ? "RECIPES / YOUR LOCKER" : "FIELD NOTES / YOUR LIBRARY"}</p>
    <h3>{category === "recipe" ? <>SAVE. <em>COOK. REPEAT.</em></> : <>LEARN. <em>BUILD. REPEAT.</em></>}</h3>
    {category !== "recipe" && <div className="resource-evidence-notice"><b>EVIDENCE STANDARD</b><p>Every educational resource in this library is grounded in peer-reviewed research. Each resource includes links to its supporting sources so you can review the evidence for yourself. Resources are for general education and are not a substitute for individualized medical advice.</p></div>}
    {busy ? <p><LoaderCircle className="spin"/> Loading resources…</p> : error ? <p className="form-error">{error}</p> : !items.length ? <p>{category === "recipe" ? "Your recipe locker is waiting. Recipes from the coaching team will appear here as they are published." : "Training guides and other resources will appear here as the coaching team publishes them."}</p> : items.map(row => <article className="member-resource-card" key={row.id}>
      <span>{row.category.toUpperCase()} · {row.access_tier.toUpperCase()}</span><h4>{row.title}</h4>
      {row.summary && <p>{row.summary}</p>}
      {row.written_content && <div className="member-resource-copy">{row.written_content}</div>}
      {row.category === "recipe" && <>
        <p>Serves {row.recipe_servings || "—"} · Prep {row.prep_minutes ?? "—"} min · Cook {row.cook_minutes ?? "—"} min</p>
        {row.ingredients?.length > 0 && <><b>Ingredients</b><ul>{row.ingredients.map((value,index)=><li key={index}>{value}</li>)}</ul></>}
        {row.instructions?.length > 0 && <><b>Method</b><ol>{row.instructions.map((value,index)=><li key={index}>{value}</li>)}</ol></>}
        {row.nutrition_per_serving && <p>Per serving: {row.nutrition_per_serving.calories || "—"} calories · Protein {row.nutrition_per_serving.protein_g || "—"} g · Carbs {row.nutrition_per_serving.carbs_g || "—"} g · Fat {row.nutrition_per_serving.fat_g || "—"} g</p>}
      </>}
      {row.video_url && <a href={row.video_url} target="_blank" rel="noreferrer"><PlayCircle size={15}/> Watch trainer video</a>}
      {urls[row.id] && <a href={urls[row.id]} target="_blank" rel="noreferrer"><PlayCircle size={15}/> Open uploaded video / media</a>}
    </article>)}
  </section>;
}