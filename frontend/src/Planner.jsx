import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Check, ChevronLeft, Clock3, Download, Eraser, FolderOpen, MapPin, MapPinPlus, Navigation, Route, Save, Trash2, Truck, Wallet } from "lucide-react";
import { api, downloadReport } from "./api";
import MapView, { routeColor } from "./MapView";
import ResultHistory from "./ResultHistory";
import { en, fa } from "./lib/utils";
import { vehicleTypes } from "./lib/vehicleTypes";
import { decimal, DeleteMapDialog, ErrorDialog, ErrorMessage, NumberField, SuccessToast, TextField } from "./ui";


function ClearMapDialog({ onCancel, onConfirm }) {
  const dialog = useRef(null);
  useEffect(() => { dialog.current.showModal(); }, []);

  return <dialog ref={dialog} className="error-dialog" aria-labelledby="clear-map-title" aria-describedby="clear-map-description" onClose={onCancel}>
    <h2 id="clear-map-title">نقشه پاک شود؟</h2>
    <p id="clear-map-description">مبدأ و مقصدها از نقشه پاک می‌شوند. گزارش اخیر و نقشه‌های ذخیره‌شده در دسترس می‌مانند.</p>
    <div className="saved-map-actions">
      <button type="button" className="button destructive-button" onClick={onConfirm}>پاک کردن نقشه</button>
      <button type="button" className="button secondary" autoFocus onClick={() => dialog.current.close()}>انصراف</button>
    </div>
  </dialog>;
}

const emptyRoutes = [];
const maxStops = 50;

function mapSearchText(value) {
  return en(value.normalize("NFKC"))
    .toLowerCase()
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\s\u200c]+/g, "");
}

function Report({ sectionRef, report, busy, mapName, canSave, changed, onSave, onDownload }) {
  const difference = report.baseline_cost == null ? null : report.baseline_cost - report.cost;
  const percent = report.baseline_cost > 0 ? Math.abs(difference / report.baseline_cost * 100) : null;
  return (
    <section ref={sectionRef} tabIndex={-1} aria-labelledby="route-report-title" className="surface section-pad report">
      <div className="section-heading">
        <div><h2 id="route-report-title">آخرین گزارش مسیرها</h2></div>
        <div className="saved-map-actions">
          {!report.result_id && <button className="button primary" disabled={Boolean(busy) || !canSave} onClick={onSave}>
            <Save size={18} /> {busy === "saving-result" ? "در حال ذخیره…" : "ذخیرهٔ نتیجه"}
          </button>}
          <button className="button secondary" disabled={Boolean(busy)} onClick={onDownload}><Download size={18} /> خروجی اکسل</button>
        </div>
      </div>
      {changed && <p className="map-help">این گزارش مربوط به تنظیمات پیشین است. برای محاسبه با تنظیمات فعلی، دوباره بهینه‌سازی کنید.</p>}
      {mapName
        ? <p className="map-help">نقشهٔ «{fa(mapName)}»{report.result_id && ". نتیجه ذخیره شده است."}</p>
        : <p className="map-help">برای ذخیرهٔ نتیجه، نقشهٔ مربوط به این گزارش را ذخیره یا بازیابی کنید.</p>}
      {report.baseline_cost != null && <div className="cost-comparison">
        <div><span>هزینهٔ مبنا</span><strong>{decimal.format(report.baseline_cost)} تومان</strong></div>
        <div><span>هزینهٔ بهینه‌شده</span><strong>{decimal.format(report.cost)} تومان</strong></div>
        <div><span>تفاوت هزینه (مبنا منهای بهینه)</span><strong>{decimal.format(report.baseline_cost - report.cost)} تومان</strong></div>
      </div>}
      {difference != null && <div className={`optimization-effect ${difference > 0 ? "positive" : difference < 0 ? "negative" : "neutral"}`}>
        {difference > 0 ? <ArrowUpRight size={20} aria-hidden="true" /> : difference < 0 ? <ArrowDownRight size={20} aria-hidden="true" /> : null}
        <strong>{difference > 0 ? "کاهش هزینه" : difference < 0 ? "افزایش هزینه" : "بدون تغییر هزینه"}</strong>
        {percent != null ? <span>{decimal.format(percent)}٪</span> : <span>درصد قابل محاسبه نیست</span>}
      </div>}
      <p className="map-help">{report.baseline_cost == null
        ? "مقایسهٔ هزینهٔ مبنا برای این نتیجه در دسترس نیست."
        : "مسیر مبنا ترتیب ورود مقصدها را با رعایت ظرفیت ترجیح می‌دهد. تفاوت منفی یعنی مسیر بهینه‌شده هزینهٔ بیشتری دارد."}</p>
      <div className="report-totals">
        <span><Truck size={18} />{fa(report.routes.length)} خودروی فعال</span>
        <span><Route size={18} />{decimal.format(report.kilometers)} کیلومتر</span>
        <span><Clock3 size={18} />{decimal.format(report.seconds / 60)} دقیقه رانندگی</span>
        <span><Wallet size={18} />{decimal.format(report.cost)} تومان</span>
      </div>
      {report.routes.map((route, index) => <details key={route.vehicle_id}>
        <summary className="route-summary">
          <ChevronLeft className="route-chevron" size={16} aria-hidden="true" />
          <strong className="route-name">
            <i className="route-dot" style={{ background: routeColor(index) }} aria-hidden="true" />
            <bdi>{fa(route.vehicle)}</bdi>
          </strong>
          <span className="route-metrics">
            <span>{decimal.format(route.load)} از {decimal.format(route.capacity)} بسته</span>
            <span>{decimal.format(route.kilometers)} کیلومتر</span>
            <span>{decimal.format(route.seconds / 60)} دقیقه</span>
            <span>{decimal.format(route.cost)} تومان</span>
          </span>
        </summary>
        <ol>{route.stops.map((stop, order) => <li key={order}>{stop.name}{stop.demand > 0 && ` · ${decimal.format(stop.demand)} بسته`}</li>)}</ol>
      </details>)}
    </section>
  );
}

export default function Planner({ email }) {
  const onboardingKey = `planner-onboarding:${email}`;
  const draftKey = `planner-draft:${email}`;
  const [draft] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(draftKey)) || {}; } catch { return {}; }
  });
  const [onboarding, setOnboarding] = useState(() => {
    try { return localStorage.getItem(onboardingKey) !== "done"; } catch { return true; }
  });
  const [completedResult, setCompletedResult] = useState(draft.completedResult ?? false);
  const [depot, setDepot] = useState(draft.depot ?? null);
  const [clearing, setClearing] = useState(false);
  const [stops, setStops] = useState(draft.stops ?? []);
  const [mode, setMode] = useState(draft.mode ?? "depot");
  const [maps, setMaps] = useState([]);
  const [mapToDelete, setMapToDelete] = useState(null);
  const [vehicles, setVehicles] = useState(null);
  const [vehicleIds, setVehicleIds] = useState(draft.vehicleIds ?? null);
  const [fleetError, setFleetError] = useState(null);
  const [name, setName] = useState(draft.name ?? "");
  const [mapId, setMapId] = useState(draft.mapId ?? "");
  const [mapQuery, setMapQuery] = useState(draft.mapQuery ?? "");
  const [activeMapId, setActiveMapId] = useState(draft.activeMapId ?? null);
  const [resultVersion, setResultVersion] = useState(0);
  const [report, setReport] = useState(draft.report ?? null);
  const [reportInputs, setReportInputs] = useState(draft.reportInputs ?? null);
  const [reportView, setReportView] = useState(0);
  const reportSection = useRef(null);
  const mapSection = useRef(null);
  const [revision, setRevision] = useState(draft.depot || draft.stops?.length ? 1 : 0);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState(null);
  const [mapError, setMapError] = useState(null);
  const [notice, setNotice] = useState("");
  const clearNotice = useCallback(() => setNotice(""), []);
  const [mapLoading, setMapLoading] = useState(true);

  useEffect(() => {
    try {
      sessionStorage.setItem(draftKey, JSON.stringify({ depot, stops, mode, vehicleIds, name, mapId, mapQuery, activeMapId, report, reportInputs, completedResult }));
    } catch { /* The planner remains usable when storage is unavailable. */ }
  }, [draftKey, depot, stops, mode, vehicleIds, name, mapId, mapQuery, activeMapId, report, reportInputs, completedResult]);

  const query = mapSearchText(mapQuery);
  const matchingMaps = maps.filter((item) => mapSearchText(item.name).includes(query));
  const selectedMap = maps.find((item) => String(item.id) === mapId);
  const selectedVehicles = (vehicles || []).filter((vehicle) => (vehicleIds || []).includes(vehicle.id));
  const samePoints = reportInputs && JSON.stringify({ depot, stops }) === JSON.stringify(reportInputs.points);
  const reportChanged = reportInputs && (!samePoints || (vehicles && reportInputs.vehicles && JSON.stringify(selectedVehicles) !== JSON.stringify(reportInputs.vehicles)));
  const reportMap = maps.find((item) => item.id === (report?.saved_map_id ?? (samePoints ? activeMapId : null)));
  const steps = [
    { label: "افزودن خودرو", done: Boolean(vehicles?.length), description: "در داشبورد خودرو، ظرفیت و هزینه‌ها را ثبت کنید.", href: "/dashboard" },
    { label: "تعیین مبدأ", done: Boolean(depot), description: "«تعیین مبدأ» را انتخاب کنید و نقطهٔ شروع را روی نقشه بزنید.", target: "planner-map" },
    { label: "افزودن مقصدها", done: stops.length > 0 && stops.every((stop) => stop.name.trim() && /^[0-9]+$/.test(stop.demand) && Number(stop.demand) > 0 && Number(stop.demand) <= 1000000), description: "مقصدها را روی نقشه اضافه کنید و تعداد بستهٔ هر مقصد را وارد کنید.", target: "planner-map" },
    { label: "انتخاب خودروها", done: Boolean(vehicleIds?.length), description: "خودروهای در دسترس را انتخاب کنید و ظرفیت آن‌ها را بررسی کنید.", target: "planner-fleet-title" },
    { label: "بهینه‌سازی مسیرها", done: Boolean(report), description: "دکمهٔ بهینه‌سازی زیر نقشه را بزنید و هزینهٔ مبنا و بهینه‌شده را مقایسه کنید.", target: "planner-map" },
    { label: "ذخیره یا دریافت گزارش", done: completedResult, description: "نقشه و نتیجه را ذخیره کنید یا گزارش اکسل بگیرید.", target: report ? "route-report-title" : "planner-map" },
  ];
  const currentStep = steps.findIndex((step) => !step.done);
  function dismissOnboarding() {
    try { localStorage.setItem(onboardingKey, "done"); } catch { /* Continue without persistence. */ }
    setOnboarding(false);
  }
  function restartOnboarding() {
    try { localStorage.removeItem(onboardingKey); } catch { /* Continue without persistence. */ }
    setCompletedResult(false);
    setOnboarding(true);
  }

  async function loadMaps() {
    setMapError(null);
    setMapLoading(true);
    try {
      const items = await api("/maps/");
      setMaps(items);
      const requestedId = new URLSearchParams(window.location.search).get("map");
      if (requestedId) {
        const map = items.find((item) => String(item.id) === requestedId);
        if (map) restore(map);
        else showError("نقشهٔ انتخاب‌شده در دسترس نیست.");
        window.history.replaceState({}, "", "/planner");
      }
    } catch (failure) {
      setMapError(failure);
    } finally {
      setMapLoading(false);
    }
  }

  async function loadFleet() {
    setFleetError(null);
    try {
      const fleet = await api("/vehicles/");
      setVehicles(fleet);
      setVehicleIds((ids) => ids === null ? fleet.map((vehicle) => vehicle.id) : ids.filter((id) => fleet.some((vehicle) => vehicle.id === id)));
    } catch (failure) {
      setFleetError(failure);
    }
  }

  useEffect(() => {
    loadMaps();
    loadFleet();
  }, []);

  function toggleVehicle(id) {
    setVehicleIds((ids) => ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]);
    setError(null);
    setNotice("");
  }

  useEffect(() => {
    if (!reportView) return;
    const section = reportSection.current;
    section?.focus({ preventScroll: true });
    section?.scrollIntoView({ block: "start", inline: "nearest" });
  }, [reportView]);

  function showReport(result) {
    setReport(result);
    setReportView((view) => view + 1);
  }

  function changeStops(next) {
    setStops(next);
    setActiveMapId(null);
    setNotice("");
  }

  function pick({ lat, lng }) {
    if (busy) return;
    const point = { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
    if (mode === "depot") {
      setDepot({ ...point, name: depot?.name || "مبدأ" });
      setActiveMapId(null);
      setNotice("");
      setMode("stop");
    } else if (stops.length < maxStops) {
      changeStops([...stops, { ...point, name: `مقصد ${fa(stops.length + 1)}`, demand: "1" }]);
    } else {
      showError(`در هر نقشه می‌توانید تا ${fa(maxStops)} مقصد اضافه کنید.`);
      return;
    }
    setError(null);
  }

  function loadMap(saved) {
    setDepot(saved.depot);
    changeStops(saved.stops.map((stop) => ({ ...stop, demand: String(stop.demand) })));
    setActiveMapId(saved.id);
    setName(saved.name);
    setMode(saved.depot ? "stop" : "depot");
    setRevision((value) => value + 1);
  }

  function restore(map) {
    setMapId(String(map.id));
    loadMap(map);
    mapSection.current?.scrollIntoView({ block: "start", inline: "nearest" });
    setNotice("نقشه بازیابی شد.");
    setError(null);
  }

  function openResult(id) {
    const map = selectedMap;
    run("opening-result", async () => {
      const result = await api(`/maps/${map.id}/results/${id}/`);
      loadMap(map);
      setReportInputs({ points: { depot: map.depot, stops: map.stops.map((stop) => ({ ...stop, demand: String(stop.demand) })) }, vehicles: null });
      showReport(result);
      setNotice("نتیجهٔ ذخیره‌شده نمایش داده شد.");
    });
  }

  function saveResult() {
    if (!activeMapId || !report) return;
    run("saving-result", async () => {
      const saved = await api(`/maps/${activeMapId}/results/`, {
        method: "POST", data: { optimization_id: report.id },
      });
      setReport(saved);
      setCompletedResult(true);
      setResultVersion((version) => version + 1);
      setNotice("نتیجهٔ بهینه‌سازی ذخیره شد.");
    });
  }

  function showError(message, trigger = document.activeElement) {
    setError({ message, trigger });
  }

  function dismissError() {
    setError(null);
    error.trigger?.focus({ preventScroll: true });
  }

  async function run(action, callback) {
    const trigger = document.activeElement;
    setBusy(action);
    setError(null);
    setNotice("");
    try {
      await callback();
    } catch (failure) {
      showError(failure, trigger);
    } finally {
      setBusy("");
    }
  }

  const completeStops = stops.every((stop) => stop.name.trim() && /^[0-9]+$/.test(stop.demand) && Number(stop.demand) >= 1 && Number(stop.demand) <= 1000000);

  function save(event) {
    event.preventDefault();
    if (!completeStops) { showError("نام و تعداد بسته‌های هر مقصد را بررسی کنید."); return; }
    run("saving", async () => {
      const saved = await api("/maps/", { method: "POST", data: { name, depot, stops } });
      setMaps((previous) => [saved, ...previous]);
      setMapQuery("");
      setMapId(String(saved.id));
      setActiveMapId(saved.id);
      setName(saved.name);
      setNotice("نقشه ذخیره شد.");
    });
  }

  function removeMap(map) {
    setMapToDelete(null);
    run("deleting", async () => {
      await api(`/maps/${map.id}/`, { method: "DELETE" });
      setMaps((previous) => previous.filter((item) => item.id !== map.id));
      setMapId((current) => current === String(map.id) ? "" : current);
      if (activeMapId === map.id) setActiveMapId(null);
      setNotice("نقشه حذف شد.");
    });
  }

  function clearMap() {
    setClearing(false);
    setDepot(null);
    setStops([]);
    setActiveMapId(null);
    setMapId("");
    setName("");
    setMode("depot");
    setError(null);
    setNotice("نقشه پاک شد.");
  }

  function optimize(event) {
    event.preventDefault();
    if (busy || !depot || !stops.length || !vehicleIds?.length) return;
    if (!completeStops) { showError("نام و تعداد بسته‌های هر مقصد را بررسی کنید."); return; }
    run("optimizing", async () => {
      setReport(null);
      setReportInputs({ points: { depot, stops }, vehicles: selectedVehicles });
      showReport(await api("/optimize/", { method: "POST", data: { depot, stops, vehicle_ids: vehicleIds } }));
    });
  }

  return (
    <main className="container workspace">
      <div className="page-heading">
        <p className="eyebrow"><Navigation size={18} /> برنامه‌ریزی</p>
        <h1>برنامه‌ریزی مسیر</h1>
        <p>مبدأ و مقصدها را روی نقشه مشخص کنید. خودروها پس از آخرین توقف به مبدأ برمی‌گردند.</p>
      </div>
      {onboarding ? <section className="surface section-pad onboarding" aria-labelledby="onboarding-title">
        <div className="section-heading">
          <div><h2 id="onboarding-title">شروع برنامه‌ریزی</h2><p>برای آماده‌کردن اولین برنامه این مراحل را دنبال کنید.</p></div>
          <button type="button" className="button quiet" onClick={dismissOnboarding}>بستن راهنما</button>
        </div>
        <ol className="onboarding-steps">
          {steps.map((step, index) => <li key={step.label} className={index === currentStep ? "onboarding-current" : ""}>
            <span aria-hidden="true">{step.done ? "✓" : fa(index + 1)}</span>
            <span>{step.label}{step.done && <span className="sr-only">، انجام شد</span>}</span>
          </li>)}
        </ol>
        {currentStep < 0 ? <div className="onboarding-next"><p>برنامهٔ شما آماده است.</p><button className="button primary" onClick={dismissOnboarding}>پایان راهنما</button></div>
          : <div className="onboarding-next">
            <p>{steps[currentStep].description}</p>
            {steps[currentStep].href
              ? <a className="button secondary" href={steps[currentStep].href}>رفتن به داشبورد</a>
              : <button type="button" className="button secondary" onClick={() => document.getElementById(steps[currentStep].target)?.scrollIntoView({ block: "start" })}>رفتن به مرحله</button>}
          </div>}
        <a className="guide-inline-link" href="/guide">راهنمای کامل</a>
      </section> : <button type="button" className="button secondary onboarding-restart" onClick={restartOnboarding}>راهنمای شروع برنامه‌ریزی</button>}
      {clearing && <ClearMapDialog onCancel={() => setClearing(false)} onConfirm={clearMap} />}
      {error && <ErrorDialog error={error.message} onDismiss={dismissError} />}
      {mapToDelete && <DeleteMapDialog map={mapToDelete} onCancel={() => setMapToDelete(null)} onConfirm={() => removeMap(mapToDelete)} />}
      {notice && <SuccessToast message={notice} onDismiss={clearNotice} />}
      <div className="planner-grid">
        <div className="planner-main">
          <section id="planner-map" ref={mapSection} className="surface section-pad map-panel">
            <div className="section-heading">
              <h2>نقشهٔ پخش</h2>
              <p className="map-help map-instruction">{mode === "depot" ? "برای تعیین مبدأ، نقطه‌ای روی نقشه انتخاب کنید." : "برای افزودن مقصد، نقطه‌ای روی نقشه انتخاب کنید."}</p>
              <div className="segmented" aria-label="نوع نقطه">
                <button type="button" aria-pressed={mode === "depot"} disabled={Boolean(busy)} onClick={() => setMode("depot")}><MapPin size={16} /> تعیین مبدأ</button>
                <button type="button" aria-pressed={mode === "stop"} disabled={Boolean(busy)} onClick={() => setMode("stop")}><MapPinPlus size={16} /> افزودن مقصد</button>
              </div>
            </div>
            <MapView depot={depot} stops={stops} routes={report?.routes || emptyRoutes} onPick={pick} revision={revision} disabled={Boolean(busy)} />
            <div className="map-footer">
              <div className="map-actions">
              <button type="button" className="button secondary" disabled={(!depot && !stops.length) || Boolean(busy)} onClick={() => setClearing(true)}><Eraser size={18} /> پاک کردن نقشه</button>
              <button type="submit" form="route-destinations" className="button primary" disabled={!depot || !stops.length || !vehicleIds?.length || Boolean(busy)}>
                {busy === "optimizing" ? <><span className="truck-loading" aria-hidden="true"><Truck size={19} /></span> در حال محاسبهٔ مسیرها…</> : <><Route size={19} /> بهینه‌سازی مسیرها</>}
              </button>
              </div>
              {busy === "optimizing" && <span className="sr-only" role="status">در حال محاسبهٔ مسیرها…</span>}
            </div>
          </section>
          {report && <Report
            sectionRef={reportSection} report={report} busy={busy} onSave={saveResult}
            mapName={reportMap?.name} canSave={Boolean(reportMap && samePoints && activeMapId)} changed={reportChanged}
            onDownload={() => run("download", async () => {
              await downloadReport(report);
              setCompletedResult(true);
            })}
          />}
        </div>
        <div className="planner-sidebar" role="region" aria-label="ایستگاه‌ها، خودروها و نقشه‌های ذخیره‌شده" tabIndex={0}>
          <section className="surface section-pad">
            <div className="section-heading"><h2>ایستگاه‌ها</h2><span className="count">{fa(stops.length)}</span></div>
            <form id="route-destinations" className="stack" onSubmit={optimize}>
              {depot ? <div className="origin-station">
                <TextField label="نام ایستگاه مبدأ" value={depot.name ?? "مبدأ"} required maxLength={80} disabled={Boolean(busy)}
                  onChange={(event) => {
                    setDepot({ ...depot, name: event.target.value });
                    setActiveMapId(null);
                  }} />
              </div> : <p className="depot-status"><MapPin size={17} /> مبدأ را روی نقشه مشخص کنید.</p>}
              {stops.length > 0 && <h3>مقصدها</h3>}
              {stops.length > 0 && <ol className={`stop-list${stops.length > 3 ? " list-scroll" : ""}`} tabIndex={stops.length > 3 ? 0 : undefined} aria-label="فهرست مقصدها">
                {stops.map((stop, i) => <li key={i} className="stop-row">
                  <span className="count">{fa(i + 1)}</span>
                  <TextField label="نام مقصد" aria-label={`نام مقصد ${fa(i + 1)}`} required maxLength={80} disabled={Boolean(busy)} value={stop.name} onChange={(e) => changeStops(stops.map((item, index) => index === i ? { ...item, name: e.target.value } : item))} />
                  <NumberField label="بسته" aria-label={`بسته‌های مقصد ${fa(i + 1)}`} integer disabled={Boolean(busy)} value={stop.demand} onChange={(demand) => changeStops(stops.map((item, index) => index === i ? { ...item, demand } : item))} />
                  <button className="icon-button" type="button" disabled={Boolean(busy)} aria-label={`حذف ${stop.name}`} onClick={() => changeStops(stops.filter((_, index) => index !== i))}><Trash2 size={16} /></button>
                </li>)}
              </ol>}
            </form>
          </section>
          <section className="surface section-pad" aria-labelledby="planner-fleet-title">
            <div className="section-heading"><h2 id="planner-fleet-title">خودروها</h2><Truck size={21} aria-hidden="true" /></div>
            {fleetError ? <>
              <ErrorMessage error={fleetError} />
              <button type="button" className="button secondary" onClick={loadFleet}>تلاش دوباره</button>
            </> : !vehicles ? <p className="map-help" role="status">در حال بارگذاری خودروها…</p>
              : vehicles.length === 0 ? <>
                <p className="map-help">هنوز خودرویی در داشبورد ثبت نشده است.</p>
                <a href="/dashboard" className="button secondary">مدیریت خودروها</a>
              </> : <>
                <p className="map-help" role="status">
                  {vehicleIds.length ? `${fa(vehicleIds.length)} از ${fa(vehicles.length)} خودرو انتخاب شده است.` : "برای بهینه‌سازی دست‌کم یک خودرو انتخاب کنید."}
                </p>
                <ul className={`planner-fleet-list${vehicles.length > 3 ? " list-scroll" : ""}`} tabIndex={vehicles.length > 3 ? 0 : undefined} aria-label="فهرست خودروها">
                  {vehicles.map((vehicle) => (
                    <li key={vehicle.id}>
                      <label className="planner-vehicle">
                        <input type="checkbox" checked={vehicleIds.includes(vehicle.id)} onChange={() => toggleVehicle(vehicle.id)} disabled={Boolean(busy)} />
                        <bdi>{fa(vehicle.name)}</bdi>
                        <small>{vehicleTypes[vehicle.vehicle_type] && <>{vehicleTypes[vehicle.vehicle_type]} · </>}{decimal.format(vehicle.capacity)} بسته</small>
                      </label>
                    </li>
                  ))}
                </ul>
              </>}
          </section>
          <section className="surface section-pad">
            <div className="section-heading"><h2>نقشه‌های ذخیره‌شده</h2><FolderOpen size={21} /></div>
            {mapError && <><ErrorMessage error={mapError} /><button className="button quiet" onClick={loadMaps} disabled={Boolean(busy)}>تلاش دوباره</button></>}
            <form className="stack" onSubmit={save}>
              <TextField label="نام نقشه" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} placeholder="مثلاً پخش غرب تهران" />
              <button className="button secondary" disabled={Boolean(busy) || mapLoading || (!depot && !stops.length)}><Save size={17} /> {busy === "saving" ? "در حال ذخیره…" : "ذخیرهٔ نقشه"}</button>
            </form>
            {maps.length > 0 && <div className="restore">
              <TextField
                label="جست‌وجوی نقشه" type="search" value={mapQuery}
                onChange={(e) => setMapQuery(e.target.value)} placeholder="نام نقشه"
              />
              {matchingMaps.length > 0 ? <>
                {query && <p className="sr-only" role="status">{fa(matchingMaps.length)} نقشه پیدا شد.</p>}
                <ul className={`saved-map-list${matchingMaps.length > 3 ? " list-scroll" : ""}`} tabIndex={matchingMaps.length > 3 ? 0 : undefined} aria-label="نقشه‌های مطابق جست‌وجو">
                  {matchingMaps.map((item) => (
                    <li key={item.id} className="saved-map-row">
                      <button
                        type="button" className="saved-map-option" aria-pressed={selectedMap?.id === item.id}
                        onClick={() => restore(item)} disabled={Boolean(busy)}
                      >
                        <bdi>{fa(item.name)}</bdi>
                        {selectedMap?.id === item.id && <Check size={16} aria-hidden="true" />}
                      </button>
                      <button
                        type="button" className="icon-button delete-map" aria-label={`حذف نقشهٔ ${fa(item.name)}`}
                        onClick={() => setMapToDelete(item)} disabled={Boolean(busy)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </li>
                  ))}
                </ul>
                {selectedMap && <ResultHistory key={selectedMap.id} mapId={selectedMap.id} version={resultVersion} busy={Boolean(busy)} onOpen={openResult} />}
              </> : <p className="map-help" role="status">نقشه‌ای با این نام پیدا نشد.</p>}
            </div>}
            {!mapLoading && !mapError && maps.length === 0 && <p className="map-help">هنوز نقشه‌ای ذخیره نشده است.</p>}
          </section>
        </div>
      </div>
    </main>
  );
}

