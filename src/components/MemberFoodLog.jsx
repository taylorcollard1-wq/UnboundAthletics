import {useEffect,useMemo,useState} from "react";
import {supabase} from "../lib/supabase.js";
import {Search,Plus,Trash2,Utensils} from "lucide-react";

const todayKey=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const emptyFood={food_name:"",brand:"",barcode:"",serving_label:"1 serving",servings:1,calories:0,protein_g:0,carbs_g:0,fat_g:0,source:"manual"};
const num=(v)=>Number(v)||0;
const KNOWN_BARCODES={
 "021000026326":{food_name:"Kraft Real Mayo Creamy & Smooth",brand:"Kraft",barcode:"021000026326",serving_label:"1 tbsp (13 g)",servings:1,calories:90,protein_g:0,carbs_g:0,fat_g:10,source:"verified_barcode"}
};
function productFood(p){
 const code=String(p.code||p._id||"").replace(/\\D/g,"");
 if(KNOWN_BARCODES[code])return {...KNOWN_BARCODES[code]};
 const n=p.nutriments||{};
 const servingGrams=num(p.serving_quantity)||Number(String(p.serving_size||"").match(/[0-9]+(?:\\.[0-9]+)?(?=\\s*g\\b)/i)?.[0])||100;
 const perServing=(key)=>n[key+"_serving"]!==undefined&&n[key+"_serving"]!==null?num(n[key+"_serving"]):num(n[key+"_100g"])*servingGrams/100;
 const kcal=n["energy-kcal_serving"]!==undefined?num(n["energy-kcal_serving"]):n["energy-kcal_100g"]!==undefined?num(n["energy-kcal_100g"])*servingGrams/100:num(n["energy-kj_serving"])/4.184||num(n["energy-kj_100g"])*servingGrams/100/4.184;
 const name=p.product_name||p.product_name_en||p.generic_name||p.generic_name_en||"";
 const brand=String(p.brands||"").split(",")[0].trim();
 return {food_name:name||(brand?brand+" product":"Unidentified food — please name it"),brand,barcode:code,serving_label:p.serving_size|| (servingGrams+" g"),servings:1,calories:Math.round(kcal*10)/10,protein_g:Math.round(perServing("proteins")*10)/10,carbs_g:Math.round(perServing("carbohydrates")*10)/10,fat_g:Math.round(perServing("fat")*10)/10,source:"open_food_facts"};
}
export default function MemberFoodLog(){
 const [day,setDay]=useState(todayKey()),[rows,setRows]=useState([]),[query,setQuery]=useState(""),[results,setResults]=useState([]),[food,setFood]=useState(emptyFood),[meal,setMeal]=useState("breakfast"),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[scanning,setScanning]=useState(false),[scanFeedback,setScanFeedback]=useState(""),[torchOn,setTorchOn]=useState(false),[focusHint,setFocusHint]=useState("Autofocus enabled · hold the barcode inside the frame"),[focusPoint,setFocusPoint]=useState(null),[cameraZoom,setCameraZoom]=useState(1),[zoomRange,setZoomRange]=useState(null),[focusRange,setFocusRange]=useState(null),[focusDistance,setFocusDistance]=useState(null);

 async function load(){setBusy(true);setError("");const start=new Date(day+"T00:00:00"),end=new Date(day+"T00:00:00");end.setDate(end.getDate()+1);const {data,error:e}=await supabase.from("member_food_logs").select("*").gte("logged_at",start.toISOString()).lt("logged_at",end.toISOString()).order("logged_at",{ascending:true});if(e)setError(e.message);else setRows(data||[]);setBusy(false)}
 useEffect(()=>{load()},[day]);

 const totals=useMemo(()=>rows.reduce((a,r)=>{a.calories+=num(r.calories)*num(r.servings);a.protein_g+=num(r.protein_g)*num(r.servings);a.carbs_g+=num(r.carbs_g)*num(r.servings);a.fat_g+=num(r.fat_g)*num(r.servings);return a},{calories:0,protein_g:0,carbs_g:0,fat_g:0}),[rows]);
 async function searchFoods(e){
  e?.preventDefault();const term=query.trim();if(!term)return;
  setBusy(true);setError("");setNotice("");setResults([]);
  const fields="code,product_name,product_name_en,generic_name,generic_name_en,brands,quantity,serving_size,serving_quantity,nutriments";
  const hosts=["https://world.openfoodfacts.net","https://world.openfoodfacts.org"];
  let lastError=null;
  try{
   for(const host of hosts){
    try{
     const url=host+"/cgi/search.pl?search_terms="+encodeURIComponent(term)+"&search_simple=1&action=process&json=1&page_size=15&fields="+fields;
     const controller=new AbortController();const timeout=window.setTimeout(()=>controller.abort(),10000);
     let response;
     try{response=await fetch(url,{signal:controller.signal,headers:{Accept:"application/json"}});}finally{window.clearTimeout(timeout);}
     if(response.status===429||response.status===503){lastError=new Error("Food database is temporarily busy.");continue;}
     if(!response.ok){lastError=new Error("Food database returned error "+response.status+".");continue;}
     const data=await response.json();
     const products=(data.products||[]).filter(p=>(p.product_name||p.product_name_en||p.generic_name||p.generic_name_en||p.brands)&&p.nutriments);
     setResults(products);
     if(products.length){setNotice(products.length+" matching products found. Choose the closest label match.");return;}
     lastError=new Error("No matching products found.");
    }catch(err){lastError=err?.name==="AbortError"?new Error("Food search timed out. Try again in a moment."):err;}
   }
   if(lastError?.message==="No matching products found.")setNotice("No matching products found. Try the brand name or enter nutrition manually.");
   else setError("Food search is temporarily unavailable. The product database may be rate-limiting requests. Please wait a moment and try again, or enter the food manually.");
  }finally{setBusy(false);}
 }
 function choose(p){setFood(productFood(p));setResults([]);setQuery("");setNotice("Nutrition values loaded. Check the serving size and values before saving.");}
 async function save(e){e.preventDefault();setBusy(true);setError("");const {data:{user}}=await supabase.auth.getUser();if(!user){setError("Please sign in again.");setBusy(false);return}const logged=new Date(day+"T12:00:00").toISOString();const {error:e2}=await supabase.from("member_food_logs").insert({...food,user_id:user.id,meal_type:meal,logged_at:logged});if(e2)setError(e2.message);else{setFood(emptyFood);setNotice("Food added to your log.");await load()}setBusy(false)}
 async function remove(id){const {error:e}=await supabase.from("member_food_logs").delete().eq("id",id);if(e)setError(e.message);else setRows(r=>r.filter(x=>x.id!==id))}
 const fmt=v=>Math.round(v*10)/10;
 return <section className="member-food-log">
 <div className="member-workouts-heading"><div><p className="eyebrow">NUTRITION / DAILY NOTES</p><h3>FOOD, <em>WITHOUT THE FUSS.</em></h3><p>Search a food or scan its barcode. Nutrition is loaded automatically when available.</p></div></div>
 <div className="food-day-row"><label>LOG DATE<input type="date" value={day} onChange={e=>setDay(e.target.value)}/></label><button type="button" onClick={()=>setDay(todayKey())}>Today</button></div>
 <div className="food-macro-strip">{[["CALORIES",fmt(totals.calories),"kcal"],["PROTEIN",fmt(totals.protein_g),"g"],["CARBS",fmt(totals.carbs_g),"g"],["FAT",fmt(totals.fat_g),"g"]].map(([label,value,unit])=><div key={label}><span>{label}</span><b>{value}<small> {unit}</small></b></div>)}</div>
 <div className="food-lookup"><form onSubmit={searchFoods}><label>SEARCH FOOD<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="e.g. Greek yogurt, oats, chicken breast"/></label><button className="button-primary" disabled={busy}><Search size={15}/> Search</button></form>
 {results.length>0&&<div className="food-search-results">{results.map((p,i)=><button type="button" key={p.code||i} onClick={()=>choose(p)}><b>{p.product_name}</b><small>{p.brands||"Brand not listed"} · {p.serving_size||"Nutrition per 100 g"}</small></button>)}</div>}</div>
 <form className="food-entry-form" onSubmit={save}><div className="food-entry-title"><Utensils size={17}/><b>ADD TO YOUR DAY</b></div>
 <label>Food name<input required maxLength="200" value={food.food_name} onChange={e=>setFood({...food,food_name:e.target.value,source:"manual"})} placeholder="Food or drink"/></label>
 <div className="food-entry-grid"><label>Meal<select value={meal} onChange={e=>setMeal(e.target.value)}><option value="breakfast">Breakfast</option><option value="lunch">Lunch</option><option value="dinner">Dinner</option><option value="snack">Snack</option></select></label><label>Servings<input type="number" min="0.1" max="100" step="0.1" value={food.servings} onChange={e=>setFood({...food,servings:Number(e.target.value)})}/></label><label>Serving size<input value={food.serving_label} onChange={e=>setFood({...food,serving_label:e.target.value})}/></label></div>

 <div className="food-entry-grid macros">{[["Calories","calories"],["Protein (g)","protein_g"],["Carbs (g)","carbs_g"],["Fat (g)","fat_g"]].map(([label,key])=><label key={key}>{label}<input type="number" min="0" step="0.1" value={food[key]} onChange={e=>setFood({...food,[key]:Number(e.target.value),source:"manual"})}/></label>)}</div>
 <button className="button-primary" disabled={busy||!food.food_name.trim()}><Plus size={15}/> Add food</button></form>
 {notice&&<p className="food-notice">{notice}</p>}{error&&<p className="form-error">{error}</p>}
 <div className="food-log-list"><h4>WHAT YOU LOGGED</h4>{busy&&!rows.length?<p>Loading food log…</p>:rows.length?rows.map(r=><article key={r.id}><div><b>{r.food_name}</b><small>{r.meal_type} · {r.servings} × {r.serving_label}</small><span>{fmt(r.calories*r.servings)} kcal · P {fmt(r.protein_g*r.servings)}g · C {fmt(r.carbs_g*r.servings)}g · F {fmt(r.fat_g*r.servings)}g</span></div><button type="button" aria-label={"Remove "+r.food_name} onClick={()=>remove(r.id)}><Trash2 size={15}/></button></article>):<p>No food logged for this day yet.</p>}</div>
 <p className="food-disclaimer">Nutrition values come from product labels in Open Food Facts when available. Values can vary by product and serving; review them before saving.</p>
 </section>
}
