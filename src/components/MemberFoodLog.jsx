import {useEffect,useMemo,useState} from "react";
import {supabase} from "../lib/supabase.js";
import {Search,Plus,Trash2,Utensils,BookOpen,ChefHat} from "lucide-react";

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
 const [day,setDay]=useState(todayKey()),[rows,setRows]=useState([]),[query,setQuery]=useState(""),[results,setResults]=useState([]),[food,setFood]=useState(emptyFood),[meal,setMeal]=useState("breakfast"),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[recipes,setRecipes]=useState([]),[recipeMode,setRecipeMode]=useState(false),[recipeName,setRecipeName]=useState(""),[recipeServings,setRecipeServings]=useState(4),[ingredients,setIngredients]=useState([]);

 async function load(){setBusy(true);setError("");const {data:{user}}=await supabase.auth.getUser();if(user){const {data:recipeData}=await supabase.from("member_food_recipes").select("*").order("updated_at",{ascending:false});setRecipes(recipeData||[])}const start=new Date(day+"T00:00:00"),end=new Date(day+"T00:00:00");end.setDate(end.getDate()+1);const {data,error:e}=await supabase.from("member_food_logs").select("*").gte("logged_at",start.toISOString()).lt("logged_at",end.toISOString()).order("logged_at",{ascending:true});if(e)setError(e.message);else setRows(data||[]);setBusy(false)}
 useEffect(()=>{load()},[day]);

 const totals=useMemo(()=>rows.reduce((a,r)=>{a.calories+=num(r.calories)*num(r.servings);a.protein_g+=num(r.protein_g)*num(r.servings);a.carbs_g+=num(r.carbs_g)*num(r.servings);a.fat_g+=num(r.fat_g)*num(r.servings);return a},{calories:0,protein_g:0,carbs_g:0,fat_g:0}),[rows]);
 async function searchFoods(e){
  e?.preventDefault();const term=query.trim();if(!term)return;
  setBusy(true);setError("");setNotice("");setResults([]);
  let saved=[];
  try{
   const {data:{user}}=await supabase.auth.getUser();
   if(user){
    const {data:prior,error:priorError}=await supabase.from("member_food_logs").select("food_name,brand,barcode,serving_label,servings,calories,protein_g,carbs_g,fat_g,source").eq("user_id",user.id).ilike("food_name","%"+term.replace(/[%_]/g,"\\$&")+"%").order("created_at",{ascending:false}).limit(12);
    if(!priorError)saved=(prior||[]).map(p=>({...p,_local:true}));
   }
   const params=new URLSearchParams({q:term,langs:"en",page:"1",page_size:"15",fields:"code,product_name,product_name_en,generic_name,generic_name_en,brands,quantity,serving_size,serving_quantity,nutriments",sort_by:"-unique_scans_n"});
   const controller=new AbortController();const timeout=window.setTimeout(()=>controller.abort(),12000);
   let response;
   try{response=await fetch("https://search.openfoodfacts.org/search?"+params.toString(),{signal:controller.signal,headers:{Accept:"application/json"}});}finally{window.clearTimeout(timeout);}
   if(!response.ok)throw new Error("Food search service returned "+response.status+".");
   const data=await response.json();
   const hits=Array.isArray(data.hits)?data.hits:Array.isArray(data.products)?data.products:[];
   const products=hits.map(hit=>hit._source||hit.product||hit).filter(p=>(p.product_name||p.product_name_en||p.generic_name||p.generic_name_en||p.brands)&&p.nutriments);
   setResults([...saved,...products]);
   if(saved.length||products.length)setNotice((saved.length?saved.length+" from your food history · ":"")+products.length+" database matches. Choose an entry.");
   else setNotice("No matching products found. Try a brand name or enter nutrition manually.");
  }catch(err){
   if(saved.length){setResults(saved);setNotice(saved.length+" matching entries from your food history. The public database is temporarily unavailable.");}
   else setError(err?.name==="AbortError"?"Food search timed out. Please try again.":"Food search is temporarily unavailable. Please try again in a moment or enter nutrition manually.");
  }finally{setBusy(false);}
 }
 function choose(p){if(p._local){setFood({...p,servings:1,source:p.source||"saved_manual"});setNotice("Your previous entry was restored. Check the serving and macros.");}else{setFood(productFood(p));setNotice("Nutrition values loaded. Check the serving size and values before saving.");}setResults([]);setQuery("");}
 function addRecipeIngredient(){if(!food.food_name.trim()){setError("Choose or enter an ingredient first.");return;}setIngredients(items=>[...items,{...food,servings:1}]);setFood(emptyFood);setNotice(food.food_name+" added to recipe ingredients.");}
 const recipeTotals=useMemo(()=>ingredients.reduce((a,item)=>{a.calories+=num(item.calories)*num(item.servings);a.protein_g+=num(item.protein_g)*num(item.servings);a.carbs_g+=num(item.carbs_g)*num(item.servings);a.fat_g+=num(item.fat_g)*num(item.servings);return a;},{calories:0,protein_g:0,carbs_g:0,fat_g:0}),[ingredients]);
 async function saveRecipe(){if(!recipeName.trim()||!ingredients.length||num(recipeServings)<=0){setError("Add a recipe name, at least one ingredient, and a valid serving count.");return;}setBusy(true);setError("");const {data:{user}}=await supabase.auth.getUser();if(!user){setError("Please sign in again.");setBusy(false);return;}const {data,error:e}=await supabase.from("member_food_recipes").insert({user_id:user.id,recipe_name:recipeName.trim(),servings:num(recipeServings),ingredients,calories:recipeTotals.calories,protein_g:recipeTotals.protein_g,carbs_g:recipeTotals.carbs_g,fat_g:recipeTotals.fat_g}).select("*").single();if(e)setError(e.message);else{setRecipes(items=>[data,...items]);setRecipeName("");setRecipeServings(4);setIngredients([]);setRecipeMode(false);setNotice("Recipe saved. Add a serving to your food log whenever you make it.");}setBusy(false);}
 function addRecipeToLog(recipe){setFood({food_name:recipe.recipe_name,brand:"",barcode:"",serving_label:"1 serving",servings:1,calories:num(recipe.calories)/num(recipe.servings),protein_g:num(recipe.protein_g)/num(recipe.servings),carbs_g:num(recipe.carbs_g)/num(recipe.servings),fat_g:num(recipe.fat_g)/num(recipe.servings),source:"saved_recipe"});setMeal("dinner");setNotice(recipe.recipe_name+" loaded at one serving. Adjust servings if needed.");}
 async function save(e){e.preventDefault();setBusy(true);setError("");const {data:{user}}=await supabase.auth.getUser();if(!user){setError("Please sign in again.");setBusy(false);return}const logged=new Date(day+"T12:00:00").toISOString();const {error:e2}=await supabase.from("member_food_logs").insert({...food,user_id:user.id,meal_type:meal,logged_at:logged});if(e2)setError(e2.message);else{setFood(emptyFood);setNotice("Food added to your log.");await load()}setBusy(false)}
 async function remove(id){const {error:e}=await supabase.from("member_food_logs").delete().eq("id",id);if(e)setError(e.message);else setRows(r=>r.filter(x=>x.id!==id))}
 const fmt=v=>Math.round(v*10)/10;
 return <section className="member-food-log">
 <div className="member-workouts-heading"><div><p className="eyebrow">NUTRITION / DAILY NOTES</p><h3>FOOD, <em>WITHOUT THE FUSS.</em></h3><p>Search the food database or your own food history, build recipes, and log the servings you eat.</p></div></div>
 <div className="food-day-row"><label>LOG DATE<input type="date" value={day} onChange={e=>setDay(e.target.value)}/></label><button type="button" onClick={()=>setDay(todayKey())}>Today</button></div>
 <div className="food-macro-strip">{[["CALORIES",fmt(totals.calories),"kcal"],["PROTEIN",fmt(totals.protein_g),"g"],["CARBS",fmt(totals.carbs_g),"g"],["FAT",fmt(totals.fat_g),"g"]].map(([label,value,unit])=><div key={label}><span>{label}</span><b>{value}<small> {unit}</small></b></div>)}</div>
 <div className="food-lookup"><form onSubmit={searchFoods}><label>SEARCH FOOD<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="e.g. Greek yogurt, oats, chicken breast"/></label><button className="button-primary" disabled={busy}><Search size={15}/> Search</button></form>
 {results.length>0&&<div className="food-search-results">{results.map((p,i)=><button type="button" key={p.code||i} onClick={()=>choose(p)}><b>{p._local?p.food_name:(p.product_name||p.product_name_en||p.generic_name||"Food item")}</b><small>{p._local?"Your previous entry":(p.brands||"Brand not listed")+" · "+(p.serving_size||"Nutrition per 100 g")}</small></button>)}</div>}</div>
 <form className="food-entry-form" onSubmit={save}><div className="food-entry-title"><Utensils size={17}/><b>{recipeMode?"BUILD A RECIPE":"ADD TO YOUR DAY"}</b></div>
 <label>Food name<input required maxLength="200" value={food.food_name} onChange={e=>setFood({...food,food_name:e.target.value,source:"manual"})} placeholder="Food or drink"/></label>
 <div className="food-entry-grid"><label>Meal<select value={meal} onChange={e=>setMeal(e.target.value)}><option value="breakfast">Breakfast</option><option value="lunch">Lunch</option><option value="dinner">Dinner</option><option value="snack">Snack</option></select></label><label>Servings<input type="number" min="0.1" max="100" step="0.1" value={food.servings} onChange={e=>setFood({...food,servings:Number(e.target.value)})}/></label><label>Serving size<input value={food.serving_label} onChange={e=>setFood({...food,serving_label:e.target.value})}/></label></div>

 <div className="food-entry-grid macros">{[["Calories","calories"],["Protein (g)","protein_g"],["Carbs (g)","carbs_g"],["Fat (g)","fat_g"]].map(([label,key])=><label key={key}>{label}<input type="number" min="0" step="0.1" value={food[key]} onChange={e=>setFood({...food,[key]:Number(e.target.value),source:"manual"})}/></label>)}</div>
 <div className="food-form-actions">{recipeMode?<button type="button" onClick={addRecipeIngredient} disabled={!food.food_name.trim()}><Plus size={15}/> Add ingredient</button>:<button className="button-primary" disabled={busy||!food.food_name.trim()}><Plus size={15}/> Add food</button>}</div></form>
 {recipeMode&&<div className="food-entry-form recipe-builder"><div className="food-entry-title"><ChefHat size={17}/><b>RECIPE BUILDER</b></div><label>Recipe name<input value={recipeName} onChange={e=>setRecipeName(e.target.value)} placeholder="e.g. Chicken rice bowls"/></label><label>Total servings this recipe makes<input type="number" min="1" max="500" step="1" value={recipeServings} onChange={e=>setRecipeServings(Number(e.target.value))}/></label><div className="food-log-list"><h4>INGREDIENTS</h4>{ingredients.length?ingredients.map((item,index)=><article key={index}><div><b>{item.food_name}</b><small>{item.servings} × {item.serving_label}</small><span>{fmt(item.calories*item.servings)} kcal · P {fmt(item.protein_g*item.servings)}g · C {fmt(item.carbs_g*item.servings)}g · F {fmt(item.fat_g*item.servings)}g</span></div><button type="button" onClick={()=>setIngredients(items=>items.filter((_,i)=>i!==index))}><Trash2 size={15}/></button></article>):<p>Search or enter each ingredient above, then tap Add ingredient.</p>}</div><p className="food-notice">Whole recipe: {fmt(recipeTotals.calories)} kcal · P {fmt(recipeTotals.protein_g)}g · C {fmt(recipeTotals.carbs_g)}g · F {fmt(recipeTotals.fat_g)}g</p><p className="food-notice">Per serving ({recipeServings||0}): {fmt(recipeTotals.calories/Math.max(1,num(recipeServings)))} kcal · P {fmt(recipeTotals.protein_g/Math.max(1,num(recipeServings)))}g · C {fmt(recipeTotals.carbs_g/Math.max(1,num(recipeServings)))}g · F {fmt(recipeTotals.fat_g/Math.max(1,num(recipeServings)))}g</p><button className="button-primary" type="button" disabled={busy||!ingredients.length||!recipeName.trim()} onClick={saveRecipe}>Save recipe</button><button type="button" onClick={()=>setRecipeMode(false)}>Cancel recipe</button></div>}
 <div className="food-recipe-library"><div className="food-entry-title"><BookOpen size={17}/><b>MY RECIPES</b></div><button type="button" onClick={()=>{setRecipeMode(v=>!v);setFood(emptyFood);setIngredients([]);setError("");}}><Plus size={15}/> Create recipe</button>{recipes.map(recipe=><article key={recipe.id}><div><b>{recipe.recipe_name}</b><small>{recipe.servings} servings · {fmt(recipe.calories/recipe.servings)} kcal per serving</small><span>P {fmt(recipe.protein_g/recipe.servings)}g · C {fmt(recipe.carbs_g/recipe.servings)}g · F {fmt(recipe.fat_g/recipe.servings)}g</span></div><button type="button" onClick={()=>addRecipeToLog(recipe)}>Add serving</button></article>)}</div>
 {notice&&<p className="food-notice">{notice}</p>}{error&&<p className="form-error">{error}</p>}
 <div className="food-log-list"><h4>WHAT YOU LOGGED</h4>{busy&&!rows.length?<p>Loading food log…</p>:rows.length?rows.map(r=><article key={r.id}><div><b>{r.food_name}</b><small>{r.meal_type} · {r.servings} × {r.serving_label}</small><span>{fmt(r.calories*r.servings)} kcal · P {fmt(r.protein_g*r.servings)}g · C {fmt(r.carbs_g*r.servings)}g · F {fmt(r.fat_g*r.servings)}g</span></div><button type="button" aria-label={"Remove "+r.food_name} onClick={()=>remove(r.id)}><Trash2 size={15}/></button></article>):<p>No food logged for this day yet.</p>}</div>
 <p className="food-disclaimer">Nutrition values come from product labels in Open Food Facts when available. Values can vary by product and serving; review them before saving.</p>
 </section>
}
