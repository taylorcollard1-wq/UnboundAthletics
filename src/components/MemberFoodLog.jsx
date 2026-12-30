import {useEffect,useMemo,useRef,useState} from "react";
import {supabase} from "../lib/supabase.js";
import {Barcode,Search,Plus,Trash2,Camera,CameraOff,Utensils} from "lucide-react";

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
 const videoRef=useRef(null),streamRef=useRef(null),scanRef=useRef(false);
 async function load(){setBusy(true);setError("");const start=new Date(day+"T00:00:00"),end=new Date(day+"T00:00:00");end.setDate(end.getDate()+1);const {data,error:e}=await supabase.from("member_food_logs").select("*").gte("logged_at",start.toISOString()).lt("logged_at",end.toISOString()).order("logged_at",{ascending:true});if(e)setError(e.message);else setRows(data||[]);setBusy(false)}
 useEffect(()=>{load()},[day]);
 useEffect(()=>()=>{streamRef.current?.getTracks().forEach(t=>t.stop())},[]);
 const totals=useMemo(()=>rows.reduce((a,r)=>{a.calories+=num(r.calories)*num(r.servings);a.protein_g+=num(r.protein_g)*num(r.servings);a.carbs_g+=num(r.carbs_g)*num(r.servings);a.fat_g+=num(r.fat_g)*num(r.servings);return a},{calories:0,protein_g:0,carbs_g:0,fat_g:0}),[rows]);
 async function searchFoods(e){e?.preventDefault();if(!query.trim())return;setBusy(true);setError("");try{const u="https://world.openfoodfacts.org/cgi/search.pl?search_terms="+encodeURIComponent(query.trim())+"&search_simple=1&action=process&json=1&page_size=12&fields=code,product_name,product_name_en,brands,serving_size,nutriments";const r=await fetch(u);if(!r.ok)throw new Error("Food search is unavailable right now.");const j=await r.json();setResults((j.products||[]).filter(p=>(p.product_name||p.product_name_en||p.generic_name||p.brands)&&p.nutriments));if(!(j.products||[]).length)setNotice("No matching products found. You can enter the nutrition values manually.");}catch(x){setError(x.message||"Food search failed.");}finally{setBusy(false)}}
 function normalizedBarcode(value){const digits=String(value||"").replace(/\\D/g,"");return digits.length===12?"0"+digits:digits}
 async function lookupBarcode(code){const scanned=String(code||"").replace(/\\D/g,"");if(!scanned){setError("No barcode was read. Try scanning again.");return}setBusy(true);setError("");setNotice("");try{
 const {data:{user}}=await supabase.auth.getUser();
 if(user){const {data:quality}=await supabase.from("food_barcode_quality").select("blocked,rejected_count").eq("barcode",scanned).maybeSingle();if(quality?.blocked||num(quality?.rejected_count)>=2){setScanFeedback("rejected");setNotice("This barcode has been rejected by at least two members. It is blocked for everyone; search for the correct product instead.");return}const {data:feedback}=await supabase.from("food_product_scan_feedback").select("*").eq("user_id",user.id).eq("barcode",scanned).maybeSingle();if(feedback?.status==="rejected"){setScanFeedback("rejected");setNotice("You previously marked this barcode as a mismatch. Please search for the correct product instead.");return}if(feedback?.status==="verified"){setFood({food_name:feedback.food_name||"",brand:feedback.brand||"",barcode:scanned,serving_label:feedback.serving_label||"1 serving",servings:1,calories:num(feedback.calories),protein_g:num(feedback.protein_g),carbs_g:num(feedback.carbs_g),fat_g:num(feedback.fat_g),source:"verified_by_member"});setScanFeedback("verified");setNotice("Your previously verified product details were restored.");return}const {data:prior}=await supabase.from("member_food_logs").select("food_name,brand,barcode,serving_label,calories,protein_g,carbs_g,fat_g").eq("user_id",user.id).eq("barcode",scanned).order("created_at",{ascending:false}).limit(1).maybeSingle();if(prior?.food_name){setFood({...prior,servings:1,source:"saved_product"});setResults([]);setQuery("");setNotice("Your previously logged product was found for this barcode. Check the serving details before adding.");return}}
 const fields="code,product_name,product_name_en,generic_name,generic_name_en,brands,quantity,serving_size,serving_quantity,nutriments";const r=await fetch("https://world.openfoodfacts.org/api/v2/product/"+encodeURIComponent(scanned)+".json?fields="+fields);if(!r.ok)throw new Error("Barcode lookup is unavailable right now.");const j=await r.json();let p=j.status===1?j.product:null;let returned=String(p?.code||p?._id||"").replace(/\\D/g,"");if(!p||!returned||normalizedBarcode(returned)!==normalizedBarcode(scanned)){const fallback=await fetch("https://world.openfoodfacts.org/cgi/search.pl?search_terms="+encodeURIComponent(scanned)+"&search_simple=1&action=process&json=1&page_size=20&fields="+fields);if(fallback.ok){const fj=await fallback.json();p=(fj.products||[]).find(x=>normalizedBarcode(x.code||x._id)===normalizedBarcode(scanned))||null;}}if(!p)throw new Error("No exact product match was found for barcode "+scanned+". The scanner did read the code, but the product database may not contain it.");const name=p.product_name||p.product_name_en||p.generic_name||p.generic_name_en;const brand=String(p.brands||"").split(",")[0].trim();if(!name&&!brand)throw new Error("The barcode matched a database record, but its product name is missing. Nothing was added. Search the product name once to identify it.");const selected=productFood({...p,code:scanned});choose({...p,code:scanned});setNotice("Matched "+(brand?brand+" ":"")+(name||"product")+" · "+selected.serving_label+". Review the serving and nutrition before adding.");}catch(x){setError(x.message||"Barcode lookup failed.");}finally{setBusy(false)}}
 function choose(p){setFood(productFood(p));setResults([]);setQuery("");setNotice("Nutrition values loaded. Check the serving size and values before saving.");}
 async function rateScan(status){const {data:{user}}=await supabase.auth.getUser();if(!user||!food.barcode){setError("Scan a barcode and sign in to verify this product.");return}const payload={user_id:user.id,barcode:food.barcode,status,food_name:food.food_name,brand:food.brand,serving_label:food.serving_label,calories:food.calories,protein_g:food.protein_g,carbs_g:food.carbs_g,fat_g:food.fat_g,updated_at:new Date().toISOString()};const {error:e}=await supabase.from("food_product_scan_feedback").upsert(payload,{onConflict:"user_id,barcode"});if(e){setError("Couldn't save product feedback: "+e.message);return}setScanFeedback(status);setNotice(status==="verified"?"Thanks — this product is saved as verified for your future scans.":"Thanks — this barcode is marked as a mismatch and won't be reused for you.");}
 async function startScan(){
 setError("");setNotice("");setFocusHint("Starting rear camera…");
 if(!("BarcodeDetector" in window)){setError("Barcode scanning isn't supported in this browser. Use product search or enter the barcode manually.");return;}
 if(!navigator.mediaDevices?.getUserMedia){setError("This browser cannot access the camera. Open the secure app address or use product search.");return;}
 try{
  const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:1920},height:{ideal:1080},frameRate:{ideal:30,max:30}}});
  streamRef.current=stream;setScanning(true);setTorchOn(false);
  const track=stream.getVideoTracks()[0];
  try{
   const caps=track.getCapabilities?.()||{};const advanced={};
   if(caps.focusMode?.includes("continuous"))advanced.focusMode="continuous";
   if(caps.exposureMode?.includes("continuous"))advanced.exposureMode="continuous";
   if(caps.whiteBalanceMode?.includes("continuous"))advanced.whiteBalanceMode="continuous";
   if(Object.keys(advanced).length)await track.applyConstraints({advanced:[advanced]});
   const settings=track.getSettings?.()||{};
   setFocusHint((settings.width||0)>=1280?"HD rear camera · continuous autofocus":"Rear camera · autofocus where supported");
  }catch{setFocusHint("Rear camera active · keep the barcode steady and well lit");}
  const detector=new window.BarcodeDetector({formats:["ean_13","ean_8","upc_a","upc_e","code_128"]});
  let lastScan=0,detecting=false;
  const tick=async(now)=>{
   if(!streamRef.current||scanRef.current)return;
   const video=videoRef.current;
   if(video?.readyState>=2&&!detecting&&now-lastScan>140){
    lastScan=now;detecting=true;
    try{const found=await detector.detect(video);if(found.length&&found[0].rawValue){scanRef.current=true;await stopScan();await lookupBarcode(found[0].rawValue);return;}}catch{}
    finally{detecting=false;}
   }
   if(streamRef.current)requestAnimationFrame(tick);
  };
  requestAnimationFrame(()=>{if(streamRef.current)requestAnimationFrame(tick);});
 }catch(e){setFocusHint("");setError(e?.name==="NotAllowedError"?"Camera access was blocked. Allow camera access in your browser settings.":e?.name==="NotFoundError"?"No camera was found on this device.":"Couldn't start the rear camera. Close other camera apps and try again.");}
 }
 async function tapToFocus(event){
  const video=videoRef.current;const track=streamRef.current?.getVideoTracks?.()[0];if(!video||!track)return;
  const rect=video.getBoundingClientRect();setFocusPoint({x:event.clientX-rect.left,y:event.clientY-rect.top});
  try{
   const caps=track.getCapabilities?.()||{};
   if(caps.focusMode?.includes("continuous"))await track.applyConstraints({advanced:[{focusMode:"continuous"}]});
   if(caps.focusDistance&&Number.isFinite(caps.focusDistance.min)){
    const target=Math.max(caps.focusDistance.min,Math.min(caps.focusDistance.max,focusDistance??caps.focusDistance.min));
    await track.applyConstraints({advanced:[{focusDistance:target}]});
    setFocusHint("Camera focus adjusted · use the focus control below for fine tuning");
   }else setFocusHint("Your browser doesn't expose manual tap focus. Continuous autofocus remains active; move the barcode slightly closer or farther until sharp.");
  }catch{setFocusHint("Manual focus isn't exposed by this camera/browser. Continuous autofocus remains active.");}
 }
 async function changeZoom(value){
  const track=streamRef.current?.getVideoTracks?.()[0];const next=Number(value);if(!track||!Number.isFinite(next))return;
  try{await track.applyConstraints({advanced:[{zoom:next}]});setCameraZoom(next);}catch{setFocusHint("Zoom control isn't available on this camera.");}
 }
 async function changeFocus(value){
  const track=streamRef.current?.getVideoTracks?.()[0];const next=Number(value);if(!track||!Number.isFinite(next))return;
  try{const caps=track.getCapabilities?.()||{};const constraint={focusDistance:next};if(caps.focusMode?.includes("manual"))constraint.focusMode="manual";await track.applyConstraints({advanced:[constraint]});setFocusDistance(next);setFocusHint("Manual focus adjusted.");}catch{setFocusHint("Manual focus control isn't available on this camera.");}
 }
 async function toggleTorch(){
  const track=streamRef.current?.getVideoTracks?.()[0];if(!track)return;
  try{const caps=track.getCapabilities?.()||{};if(!caps.torch){setNotice("Flashlight control isn't supported by this camera/browser.");return;}const next=!torchOn;await track.applyConstraints({advanced:[{torch:next}]});setTorchOn(next);}catch{setNotice("This camera doesn't allow flashlight control right now.");}
 }
 async function stopScan(){const track=streamRef.current?.getVideoTracks?.()[0];if(track&&torchOn){try{await track.applyConstraints({advanced:[{torch:false}]});}catch{}}streamRef.current?.getTracks().forEach(t=>t.stop());streamRef.current=null;scanRef.current=false;setTorchOn(false);setScanning(false)}
 useEffect(()=>{if(scanning&&videoRef.current&&streamRef.current){videoRef.current.srcObject=streamRef.current;videoRef.current.play().catch(()=>{})}},[scanning]);
 async function save(e){e.preventDefault();setBusy(true);setError("");const {data:{user}}=await supabase.auth.getUser();if(!user){setError("Please sign in again.");setBusy(false);return}const logged=new Date(day+"T12:00:00").toISOString();const {error:e2}=await supabase.from("member_food_logs").insert({...food,user_id:user.id,meal_type:meal,logged_at:logged});if(e2)setError(e2.message);else{setFood(emptyFood);setNotice("Food added to your log.");await load()}setBusy(false)}
 async function remove(id){const {error:e}=await supabase.from("member_food_logs").delete().eq("id",id);if(e)setError(e.message);else setRows(r=>r.filter(x=>x.id!==id))}
 const fmt=v=>Math.round(v*10)/10;
 return <section className="member-food-log">
 <div className="member-workouts-heading"><div><p className="eyebrow">NUTRITION / DAILY NOTES</p><h3>FOOD, <em>WITHOUT THE FUSS.</em></h3><p>Search a food or scan its barcode. Nutrition is loaded automatically when available.</p></div></div>
 <div className="food-day-row"><label>LOG DATE<input type="date" value={day} onChange={e=>setDay(e.target.value)}/></label><button type="button" onClick={()=>setDay(todayKey())}>Today</button></div>
 <div className="food-macro-strip">{[["CALORIES",fmt(totals.calories),"kcal"],["PROTEIN",fmt(totals.protein_g),"g"],["CARBS",fmt(totals.carbs_g),"g"],["FAT",fmt(totals.fat_g),"g"]].map(([label,value,unit])=><div key={label}><span>{label}</span><b>{value}<small> {unit}</small></b></div>)}</div>
 <div className="food-lookup"><form onSubmit={searchFoods}><label>SEARCH FOOD<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="e.g. Greek yogurt, oats, chicken breast"/></label><button className="button-primary" disabled={busy}><Search size={15}/> Search</button></form>
 <div className="food-scan-actions"><button type="button" onClick={scanning?stopScan:startScan}><Barcode size={17}/>{scanning?"Stop scanner":"Scan barcode"}</button><span>Barcode scan uses your camera.</span></div>
 {scanning&&<div className="food-camera"><div className="food-camera-view"><video ref={videoRef} muted playsInline autoPlay onClick={tapToFocus} aria-label="Camera preview. Tap the barcode area to focus."/><span className="food-focus-reticle" style={focusPoint?{left:focusPoint.x,top:focusPoint.y}:undefined} aria-hidden="true"/><div className="food-scan-frame" aria-hidden="true"><i/><i/><i/><i/></div><span className="food-camera-tip">Center barcode · move slowly closer until sharp</span></div><p className="food-focus-hint">{focusHint}</p>{zoomRange&&zoomRange.max>zoomRange.min&&<label className="food-camera-adjust">CAMERA ZOOM <input type="range" min={zoomRange.min} max={zoomRange.max} step="0.1" value={cameraZoom} onChange={e=>changeZoom(e.target.value)}/></label>}{focusRange&&focusRange.max>focusRange.min&&<label className="food-camera-adjust">MANUAL FOCUS <input type="range" min={focusRange.min} max={focusRange.max} step="0.01" value={focusDistance??focusRange.min} onChange={e=>changeFocus(e.target.value)}/></label>}<div className="food-camera-controls"><button type="button" onClick={toggleTorch}><Camera size={15}/>{torchOn?"Turn flash off":"Turn flash on"}</button><button type="button" onClick={stopScan}><CameraOff size={15}/> Close camera</button></div></div>}
 {results.length>0&&<div className="food-search-results">{results.map((p,i)=><button type="button" key={p.code||i} onClick={()=>choose(p)}><b>{p.product_name}</b><small>{p.brands||"Brand not listed"} · {p.serving_size||"Nutrition per 100 g"}</small></button>)}</div>}</div>
 <form className="food-entry-form" onSubmit={save}><div className="food-entry-title"><Utensils size={17}/><b>ADD TO YOUR DAY</b></div>
 <label>Food name<input required maxLength="200" value={food.food_name} onChange={e=>setFood({...food,food_name:e.target.value,source:"manual"})} placeholder="Food or drink"/></label>
 <div className="food-entry-grid"><label>Meal<select value={meal} onChange={e=>setMeal(e.target.value)}><option value="breakfast">Breakfast</option><option value="lunch">Lunch</option><option value="dinner">Dinner</option><option value="snack">Snack</option></select></label><label>Servings<input type="number" min="0.1" max="100" step="0.1" value={food.servings} onChange={e=>setFood({...food,servings:Number(e.target.value)})}/></label><label>Serving size<input value={food.serving_label} onChange={e=>setFood({...food,serving_label:e.target.value})}/></label></div>
 {food.barcode&&<div className="food-scan-feedback"><p><b>Did the scan match the product label?</b></p><p>Check the name and nutrition against the package before confirming.</p><div><button type="button" disabled={scanFeedback==="verified"} onClick={()=>rateScan("verified")}>Yes, matches label</button><button type="button" disabled={scanFeedback==="rejected"} onClick={()=>rateScan("rejected")}>No, wrong product</button></div>{scanFeedback==="verified"&&<small>Verified and saved for future scans.</small>}{scanFeedback==="rejected"&&<small>Marked as a mismatch; this result won't be reused for your account.</small>}</div>}
 <div className="food-entry-grid macros">{[["Calories","calories"],["Protein (g)","protein_g"],["Carbs (g)","carbs_g"],["Fat (g)","fat_g"]].map(([label,key])=><label key={key}>{label}<input type="number" min="0" step="0.1" value={food[key]} onChange={e=>setFood({...food,[key]:Number(e.target.value),source:"manual"})}/></label>)}</div>
 <button className="button-primary" disabled={busy||!food.food_name.trim()}><Plus size={15}/> Add food</button></form>
 {notice&&<p className="food-notice">{notice}</p>}{error&&<p className="form-error">{error}</p>}
 <div className="food-log-list"><h4>WHAT YOU LOGGED</h4>{busy&&!rows.length?<p>Loading food log…</p>:rows.length?rows.map(r=><article key={r.id}><div><b>{r.food_name}</b><small>{r.meal_type} · {r.servings} × {r.serving_label}</small><span>{fmt(r.calories*r.servings)} kcal · P {fmt(r.protein_g*r.servings)}g · C {fmt(r.carbs_g*r.servings)}g · F {fmt(r.fat_g*r.servings)}g</span></div><button type="button" aria-label={"Remove "+r.food_name} onClick={()=>remove(r.id)}><Trash2 size={15}/></button></article>):<p>No food logged for this day yet.</p>}</div>
 <p className="food-disclaimer">Nutrition values come from product labels in Open Food Facts when available. Values can vary by product and serving; review them before saving.</p>
 </section>
}
