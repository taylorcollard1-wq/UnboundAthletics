import { useEffect, useMemo, useState } from "react";
import { Camera, FileText, Ruler, Scale, Upload, Activity } from "lucide-react";
import { supabase } from "../lib/supabase.js";

const measurementFields = [
  ["bust_in", "Bust"], ["under_bust_in", "Under-bust"], ["waist_in", "Waist"],
  ["hips_in", "Hips"], ["thighs_in", "Thighs"], ["biceps_in", "Biceps"],
  ["neck_in", "Neck"], ["calves_in", "Calves"]
];
const photoViews = [["front","Front"],["side","Side"],["back","Back"],["other","Other"]];
const blankMeasures = Object.fromEntries(measurementFields.map(([key]) => [key, ""]));

function dateInputValue(date = new Date()) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}
function dateAtNoon(value) {
  return value ? new Date(value + "T12:00:00").toISOString() : new Date().toISOString();
}

function PhotoCompare({ title, left, right }) {
  if (!left || !right) return null;
  return <article className="receipt-compare-card">
    <div className="receipt-compare-heading"><b>{title}</b><span>{left.view_type.toUpperCase()} VIEW</span></div>
    <div className="receipt-compare-images">
      <figure><img src={left.url} alt={"Earlier progress photo, " + left.view_type + " view"} /><figcaption>EARLIER · {new Date(left.captured_at).toLocaleDateString()}</figcaption></figure>
      <figure><img src={right.url} alt={"Latest progress photo, " + right.view_type + " view"} /><figcaption>LATEST · {new Date(right.captured_at).toLocaleDateString()}</figcaption></figure>
    </div>
  </article>;
}

export default function MemberReceiptsPanel({ isPaid = false, isUnleashed = false }) {
  const [userId, setUserId] = useState("");
  const [entries, setEntries] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [reports, setReports] = useState([]);
  const [photoUrls, setPhotoUrls] = useState({});
  const [recordedDate, setRecordedDate] = useState(dateInputValue());
  const [weight, setWeight] = useState("");
  const [weightUnit, setWeightUnit] = useState("lb");
  const [weightDisplayUnit, setWeightDisplayUnit] = useState("lb");
  const [bodyFat, setBodyFat] = useState("");
  const [measurements, setMeasurements] = useState(blankMeasures);
  const [notes, setNotes] = useState("");
  const [photo, setPhoto] = useState(null);
  const [photoView, setPhotoView] = useState("front");
  const [photoDate, setPhotoDate] = useState(dateInputValue());
  const [dexa, setDexa] = useState(null);
  const [dexaDate, setDexaDate] = useState("");
  const [selectedView, setSelectedView] = useState("front");
  const [selectedMetric, setSelectedMetric] = useState("weight");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setError("");
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) throw new Error("Please sign in to open your Receipts.");
      setUserId(auth.user.id);
      const [measurementResult, photoResult, reportResult] = await Promise.all([
        supabase.from("member_receipt_measurements").select("*").order("recorded_at", { ascending: false }),
        supabase.from("member_receipt_photos").select("*").order("captured_at", { ascending: true }),
        supabase.from("member_receipt_dexa_reports").select("*").order("uploaded_at", { ascending: false })
      ]);
      if (measurementResult.error) throw measurementResult.error;
      if (photoResult.error) throw photoResult.error;
      if (reportResult.error) throw reportResult.error;
      setEntries(measurementResult.data || []);
      setPhotos(photoResult.data || []);
      setReports(reportResult.data || []);
      const urls = await Promise.all((photoResult.data || []).map(async row => {
        const { data, error: urlError } = await supabase.storage.from("member-private").createSignedUrl(row.storage_path, 300);
        if (urlError) return [row.id, ""];
        return [row.id, data.signedUrl];
      }));
      setPhotoUrls(Object.fromEntries(urls));
    } catch (e) {
      setError(e?.message || "Could not load your Receipts.");
    }
  }

  useEffect(() => { load(); }, []);

  const selectedPhotos = useMemo(() => photos
    .filter(row => row.view_type === selectedView && photoUrls[row.id])
    .map(row => ({ ...row, url: photoUrls[row.id] }))
    .sort((a,b) => new Date(a.captured_at) - new Date(b.captured_at)), [photos, photoUrls, selectedView]);

  const metricOptions = useMemo(() => {
    const options = [{ key: "weight", label: "Weight", unit: weightDisplayUnit }];
    if (entries.some(row => row.body_fat_percent !== null && row.body_fat_percent !== undefined)) options.push({ key: "body_fat_percent", label: "Body fat", unit: "%" });
    measurementFields.forEach(([key, label]) => { if (entries.some(row => row[key] !== null && row[key] !== undefined)) options.push({ key, label, unit: "in" }); });
    return options.filter(option => option.key !== "weight" || entries.some(row => row.weight !== null && row.weight !== undefined));
  }, [entries, weightDisplayUnit]);
  const activeMetric = metricOptions.find(option => option.key === selectedMetric) || metricOptions[0];
  const metricSeries = useMemo(() => {
    if (!activeMetric) return [];
    const targetUnit = activeMetric.unit;
    return entries.map(row => {
      let value = row[activeMetric.key];
      const unit = activeMetric.key === "weight" ? (row.weight_unit || targetUnit) : targetUnit;
      if (value === null || value === undefined || value === "") return null;
      value = Number(value);
      if (activeMetric.key === "weight" && unit !== targetUnit) value = unit === "kg" ? value * 2.2046226218 : value / 2.2046226218;
      return { date: row.recorded_at, value, unit: targetUnit };
    }).filter(Boolean).sort((a,b) => new Date(a.date) - new Date(b.date));
  }, [entries, activeMetric]);
  const graphMin = metricSeries.length ? Math.min(...metricSeries.map(point => point.value)) : 0;
  const graphMax = metricSeries.length ? Math.max(...metricSeries.map(point => point.value)) : 1;
  const graphRange = Math.max(0.1, graphMax - graphMin);
  const graphCoordinates = metricSeries.map((point,index) => ({ x: metricSeries.length === 1 ? 160 : 18 + index * (284 / (metricSeries.length - 1)), y: 94 - ((point.value - graphMin) / graphRange) * 76 }));
  const graphPolyline = graphCoordinates.map(point => point.x + "," + point.y).join(" ");

  async function saveMeasurement(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const payload = {
        client_id: userId,
        recorded_at: dateAtNoon(recordedDate),
        weight: weight.trim() ? Number(weight) : null,
        weight_unit: weight.trim() ? weightUnit : null,
        body_fat_percent: isPaid && bodyFat.trim() ? Number(bodyFat) : null,
        notes: notes.trim(),
        ...Object.fromEntries(measurementFields.map(([key]) => [key, isPaid && measurements[key].trim() ? Number(measurements[key]) : null]))
      };
      const hasValue = payload.weight !== null || payload.body_fat_percent !== null ||
        measurementFields.some(([key]) => payload[key] !== null) || payload.notes;
      if (!hasValue) throw new Error("Add at least one measurement before saving.");
      const { error: saveError } = await supabase.from("member_receipt_measurements").insert(payload);
      if (saveError) throw saveError;
      setWeight(""); setBodyFat(""); setMeasurements(blankMeasures); setNotes("");
      setNotice("Measurement snapshot saved.");
      await load();
    } catch (e) {
      setError(e?.message || "Could not save this measurement snapshot.");
    } finally { setBusy(false); }
  }

  async function uploadPhoto(event) {
    event.preventDefault();
    if (!photo || busy) return;
    setBusy(true); setError(""); setNotice("");
    let path = "";
    try {
      if (!userId) throw new Error("Please sign in again before uploading.");
      if (!["image/jpeg","image/png","image/webp"].includes(photo.type)) throw new Error("Choose a JPG, PNG, or WebP image.");
      path = userId + "/receipts/photos/" + crypto.randomUUID() + "-" + photo.name.replace(/[^a-z0-9._-]/gi, "_");
      const { error: uploadError } = await supabase.storage.from("member-private").upload(path, photo, { contentType: photo.type, upsert: false });
      if (uploadError) throw uploadError;
      const { error: rowError } = await supabase.from("member_receipt_photos").insert({
        client_id: userId, storage_path: path, view_type: photoView, captured_at: dateAtNoon(photoDate)
      });
      if (rowError) throw rowError;
      path = "";
      setPhoto(null);
      setNotice("Progress photo added. Your first-versus-newest and previous-versus-newest comparisons have been updated.");
      await load();
    } catch (e) {
      if (path) await supabase.storage.from("member-private").remove([path]);
      setError(e?.message || "Photo upload failed.");
    } finally { setBusy(false); }
  }

  async function uploadDexa(event) {
    event.preventDefault();
    if (!dexa || busy) return;
    setBusy(true); setError(""); setNotice("");
    let path = "";
    try {
      if (dexa.type !== "application/pdf") throw new Error("Choose a PDF DEXA report.");
      path = userId + "/receipts/dexa/" + crypto.randomUUID() + "-" + dexa.name.replace(/[^a-z0-9._-]/gi, "_");
      const { error: uploadError } = await supabase.storage.from("member-coaching-files").upload(path, dexa, { contentType: "application/pdf", upsert: false });
      if (uploadError) throw uploadError;
      const { error: rowError } = await supabase.from("member_receipt_dexa_reports").insert({
        client_id: userId, storage_path: path, scan_date: dexaDate || null, label: dexa.name
      });
      if (rowError) throw rowError;
      path = "";
      setDexa(null); setDexaDate("");
      setNotice("DEXA report uploaded privately.");
      await load();
    } catch (e) {
      if (path) await supabase.storage.from("member-coaching-files").remove([path]);
      setError(e?.message || "DEXA upload failed.");
    } finally { setBusy(false); }
  }

  async function openReport(row) {
    setError("");
    const { data, error: urlError } = await supabase.storage.from("member-coaching-files").createSignedUrl(row.storage_path, 300);
    if (urlError) { setError(urlError.message || "Could not open the DEXA report."); return; }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  return <section className="member-receipts">
    <p className="eyebrow">YOUR WORK / YOUR RECORD</p>
    <h3>THE <em>RECEIPTS.</em></h3>
    <p className="receipt-intro">A dated record of the work you put in. Track measurements, keep your original photos, and compare progress over time. No judgment. Just your data.</p>
    {error && <p className="form-error">{error}</p>}
    {notice && <p className="form-success">{notice}</p>}

    <section className="receipt-section">
      <div className="receipt-section-title"><Scale/><div><h4>MEASUREMENT LOG</h4><p>Every entry is saved as its own dated snapshot.</p></div></div>
      <form className="receipt-form" onSubmit={saveMeasurement}>
        <label>Entry date<input type="date" value={recordedDate} onChange={e=>setRecordedDate(e.target.value)} /></label>
        <div className="receipt-input-grid">
          <label>Weight<input type="number" min="0" step=".1" value={weight} onChange={e=>setWeight(e.target.value)} placeholder="—"/></label>
          <label>Record weight in<select value={weightUnit} onChange={e=>setWeightUnit(e.target.value)}><option value="lb">Pounds (lb)</option><option value="kg">Kilograms (kg)</option></select></label>
          {weight.trim() && Number(weight)>0 && <p className="receipt-weight-conversion">ALSO EQUALS · {weightUnit==="lb"?(Number(weight)/2.2046226218).toFixed(1)+" kg":(Number(weight)*2.2046226218).toFixed(1)+" lb"}</p>}
          {isPaid && <label>Body fat %<input type="number" min="0" max="100" step=".1" value={bodyFat} onChange={e=>setBodyFat(e.target.value)} placeholder="—"/></label>}
        </div>
        {isPaid ? <><p className="receipt-unit-label"><Ruler size={14}/> BODY MEASUREMENTS · INCHES</p><div className="receipt-input-grid">{measurementFields.map(([key,label])=><label key={key}>{label}<input type="number" min="0" step=".1" value={measurements[key]} onChange={e=>setMeasurements(old=>({...old,[key]:e.target.value}))} placeholder="—"/></label>)}</div></> : <p className="receipt-locked-note">Body measurements and body composition unlock with a paid coaching membership.</p>}
        <label>Notes (optional)<textarea rows="2" value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Strength, energy, milestones, or anything you want to remember."/></label>
        <button className="button-primary" disabled={busy}>SAVE MEASUREMENTS <Activity size={15}/></button>
      </form>
      <section className="receipt-trends">
        <div><h5>EXPLORE YOUR MEASUREMENTS</h5><p>Choose any measurement to see every recorded entry over time.</p></div>
        {metricOptions.length ? <>
          <div className="receipt-metric-buttons">{metricOptions.map(option=><button type="button" key={option.key} className={activeMetric?.key===option.key?"active":""} aria-pressed={activeMetric?.key===option.key} onClick={()=>setSelectedMetric(option.key)}><span>{option.label}</span><b>{(()=>{const row=entries.find(item=>item[option.key]!==null&&item[option.key]!==undefined);return row?Number(row[option.key]).toFixed(1).replace(/\\.0$/,""):"—"})()} {option.unit}</b><small>VIEW GRAPH ↗</small></button>)}</div>
          <div className="receipt-metric-chart">
            <div className="receipt-metric-chart-heading"><div><span>HISTORY GRAPH</span><strong>{activeMetric?.label}</strong></div><div className="receipt-weight-unit-toggle"><button type="button" className={weightDisplayUnit==="lb"?"active":""} onClick={()=>setWeightDisplayUnit("lb")}>LB</button><button type="button" className={weightDisplayUnit==="kg"?"active":""} onClick={()=>setWeightDisplayUnit("kg")}>KG</button></div><b>{metricSeries.length} ENTRIES</b></div>
            {metricSeries.length>1 ? <><svg viewBox="0 0 320 120" role="img" aria-label={activeMetric.label+" measurement history graph"}><line x1="12" y1="94" x2="308" y2="94" stroke="currentColor" opacity=".2"/><polyline fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={graphPolyline}/>{graphCoordinates.map((point,index)=><circle key={metricSeries[index].date+"-"+index} cx={point.x} cy={point.y} r="3.5" fill="currentColor"><title>{new Date(metricSeries[index].date).toLocaleDateString()+": "+metricSeries[index].value.toFixed(1)+" "+metricSeries[index].unit}</title></circle>)}</svg><div className="receipt-metric-chart-meta"><span>{new Date(metricSeries[0].date).toLocaleDateString()}</span><strong>{graphMin.toFixed(1)}–{graphMax.toFixed(1)} {activeMetric.unit}</strong><span>{new Date(metricSeries[metricSeries.length-1].date).toLocaleDateString()}</span></div></> : <p>{metricSeries.length===1?"One entry saved. Add another recorded value to see your trend line.":"No recorded values for this measurement yet."}</p>}
            <div className="receipt-metric-data">{metricSeries.slice().reverse().map((point,index)=><span key={point.date+"-"+index}><b>{new Date(point.date).toLocaleDateString()}</b>{point.value.toFixed(1).replace(/\\.0$/,"")} {point.unit}</span>)}</div>
          </div>
        </> : <p>Save your first measurement snapshot to start building your graphs.</p>}
      </section>
      <div className="receipt-history">
        <h5>YOUR HISTORY</h5>
        {entries.length ? entries.map(row=><article key={row.id}>
          <b>{new Date(row.recorded_at).toLocaleDateString()}</b>
          <div className="receipt-history-values">{row.weight !== null && <span>Weight: {row.weight} {row.weight_unit} · {row.weight_unit==="lb"?(Number(row.weight)/2.2046226218).toFixed(1)+" kg":(Number(row.weight)*2.2046226218).toFixed(1)+" lb"}</span>}{row.body_fat_percent !== null && <span>Body fat: {row.body_fat_percent}%</span>}{measurementFields.map(([key,label])=>row[key] !== null && <span key={key}>{label}: {row[key]} in</span>)}</div>
          {row.notes && <p>{row.notes}</p>}
        </article>) : <p>No measurement entries yet. Your first snapshot starts here.</p>}
      </div>
    </section>

    <section className="receipt-section">
      <div className="receipt-section-title"><Camera/><div><h4>PHOTO RECEIPTS</h4><p>Original uploads stay untouched. Compare matching views side by side.</p></div></div>
      {isPaid ? <form className="receipt-form" onSubmit={uploadPhoto}>
        <div className="receipt-input-grid"><label>Photo view<select value={photoView} onChange={e=>setPhotoView(e.target.value)}>{photoViews.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><label>Photo date<input type="date" value={photoDate} onChange={e=>setPhotoDate(e.target.value)}/></label></div>
        <label>Choose photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setPhoto(e.target.files?.[0]||null)}/></label>
        <button className="button-primary" disabled={!photo||busy}><Upload size={15}/> ADD PHOTO</button>
      </form> : <p className="receipt-locked-note">Private progress photo uploads unlock with a paid coaching membership.</p>}
      {photos.length > 0 && <><div className="receipt-view-tabs">{photoViews.map(([value,label])=><button type="button" key={value} className={selectedView===value?"active":""} onClick={()=>setSelectedView(value)}>{label}</button>)}</div>
        {selectedPhotos.length >= 2 ? <div className="receipt-comparisons">
          <PhotoCompare title="FIRST UPLOAD VS. NEWEST" left={selectedPhotos[0]} right={selectedPhotos[selectedPhotos.length-1]}/>
          {selectedPhotos.length >= 2 && <PhotoCompare title="PREVIOUS UPLOAD VS. NEWEST" left={selectedPhotos.length > 1 ? selectedPhotos[selectedPhotos.length-2] : null} right={selectedPhotos[selectedPhotos.length-1]}/>}
        </div> : <p className="receipt-locked-note">{selectedPhotos.length === 1 ? "One " + selectedView + " photo saved. Add another matching view to unlock comparisons." : "No " + selectedView + " photos yet. Choose another view or upload your first one."}</p>}
      </>}
    </section>

    <section className="receipt-section">
      <div className="receipt-section-title"><FileText/><div><h4>DEXA REPORTS</h4><p>Keep scan reports with your progress history.</p></div></div>
      {isUnleashed ? <form className="receipt-form" onSubmit={uploadDexa}>
        <div className="receipt-input-grid"><label>Scan date<input type="date" value={dexaDate} onChange={e=>setDexaDate(e.target.value)}/></label><label>Report PDF<input type="file" accept="application/pdf" onChange={e=>setDexa(e.target.files?.[0]||null)}/></label></div>
        <button className="button-primary" disabled={!dexa||busy}><Upload size={15}/> UPLOAD DEXA REPORT</button>
      </form> : <p className="receipt-locked-note">DEXA report uploads are available with the Unleashed membership.</p>}
      {reports.map(row=><article className="receipt-report-row" key={row.id}><span>{row.label} · {row.scan_date ? new Date(row.scan_date+"T12:00:00").toLocaleDateString() : new Date(row.uploaded_at).toLocaleDateString()}</span><button type="button" className="trainer-small-button" onClick={()=>openReport(row)}><FileText size={14}/> OPEN REPORT</button></article>)}
    </section>
  </section>;
}
