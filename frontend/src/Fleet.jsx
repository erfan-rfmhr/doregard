import { useCallback, useEffect, useRef, useState } from "react";
import { Coins, Pencil, Plus, Trash2, Truck, X } from "lucide-react";
import { api } from "./api";
import DashboardMaps from "./DashboardMaps";
import { fa } from "./lib/utils";
import { decimal, errorField, ErrorMessage, NumberField, SuccessToast, TextField } from "./ui";

import { vehicleTypes } from "./lib/vehicleTypes";
function DeleteVehicleDialog({ vehicle, onCancel, onConfirm }) {
  const dialog = useRef(null);

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  return <dialog ref={dialog} className="error-dialog" aria-labelledby="delete-vehicle-title" aria-describedby="delete-vehicle-description" onClose={onCancel}>
    <h2 id="delete-vehicle-title">خودرو حذف شود؟</h2>
    <p id="delete-vehicle-description">خودروی «{fa(vehicle.name)}» از ناوگان حذف می‌شود.</p>
    <div className="saved-map-actions">
      <button type="button" className="button destructive-button" onClick={onConfirm}>حذف خودرو</button>
      <button type="button" className="button secondary" autoFocus onClick={() => dialog.current.close()}>انصراف</button>
    </div>
  </dialog>;
}

const empty = { name: "", vehicle_type: "", capacity: "", cost_per_km: "", fixed_cost: "0" };
const wholeAmount = (value) => String(value).replace(/\.0+$/, "");
const money = (value) => decimal.format(value) + " تومان";

export default function Fleet() {
  const [vehicles, setVehicles] = useState(null);
  const [driver, setDriver] = useState("");
  const [form, setForm] = useState(null);
  const [vehicleToDelete, setVehicleToDelete] = useState(null);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const clearMessage = useCallback(() => setMessage(""), []);
  const [error, setError] = useState(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([api("/vehicles/"), api("/profile/")]).then(([fleet, profile]) => {
      if (!active) return;
      setVehicles(fleet);
      setDriver(wholeAmount(profile.driver_cost_per_hour));
    }).catch((failure) => { if (active) setError({ scope: "load", failure }); });
    return () => { active = false; };
  }, [reload]);

  async function run(scope, action) {
    setBusy(scope);
    setError(null);
    setMessage("");
    try {
      await action();
    } catch (failure) {
      setError({ scope, failure });
    } finally {
      setBusy("");
    }
  }

  function saveDriver(event) {
    event.preventDefault();
    run("driver", async () => {
      const profile = await api("/profile/", { method: "PATCH", data: { driver_cost_per_hour: driver } });
      setDriver(wholeAmount(profile.driver_cost_per_hour));
      setMessage("دستمزد راننده ذخیره شد.");
    });
  }

  function saveVehicle(event) {
    event.preventDefault();
    run("vehicle", async () => {
      const updated = await api(form.id ? `/vehicles/${form.id}/` : "/vehicles/", {
        method: form.id ? "PATCH" : "POST", data: form,
      });
      setVehicles((previous) => form.id
        ? previous.map((vehicle) => vehicle.id === form.id ? updated : vehicle)
        : [...previous, updated]);
      setForm(null);
      setMessage("خودرو ذخیره شد.");
    });
  }

  function remove(vehicle) {
    setVehicleToDelete(null);
    run("remove", async () => {
      await api(`/vehicles/${vehicle.id}/`, { method: "DELETE" });
      setVehicles((previous) => previous.filter((item) => item.id !== vehicle.id));
      setForm(null);
      setMessage("خودرو حذف شد.");
    });
  }

  const vehicleError = error?.scope === "vehicle" ? error.failure : null;
  const driverError = error?.scope === "driver" ? error.failure : null;
  const update = (key, value) => setForm((previous) => ({ ...previous, [key]: value }));

  return (
    <main className="container workspace">
      <div className="page-heading">
        <p className="eyebrow"><Truck size={18} /> داشبورد</p>
        <h1>ناوگان و هزینه‌ها</h1>
        <p>هزینه‌ها را به تومان وارد کنید. دوره گرد از این مقادیر برای مقایسهٔ مسیرها استفاده می‌کند.</p>
      </div>
      {vehicleToDelete && <DeleteVehicleDialog vehicle={vehicleToDelete} onCancel={() => setVehicleToDelete(null)} onConfirm={() => remove(vehicleToDelete)} />}
      {message && <SuccessToast message={message} onDismiss={clearMessage} />}
      {["load", "remove"].includes(error?.scope) && <ErrorMessage error={error.failure} />}
      {!vehicles ? (
        error ? <button className="button secondary" onClick={() => { setError(null); setReload(reload + 1); }}>تلاش دوباره</button>
          : <p role="status">در حال بارگذاری ناوگان…</p>
      ) : (
        <div className="profile-grid">
          <section className="surface section-pad">
            <div className="section-heading">
              <div><h2>خودروها</h2><p>ظرفیت هر خودرو بر اساس تعداد بسته است.</p></div>
              <button className="button primary" disabled={Boolean(busy)} onClick={() => { setForm(empty); setError(null); }}><Plus size={18} /> افزودن خودرو</button>
            </div>
            {form && <form className="vehicle-form" onSubmit={saveVehicle}>
              <div className="section-heading">
                <h3>{form.id ? "ویرایش خودرو" : "خودروی جدید"}</h3>
                <button className="icon-button" type="button" disabled={Boolean(busy)} aria-label="بستن فرم خودرو" onClick={() => setForm(null)}><X size={18} /></button>
              </div>
              <div className="fields-grid">
                <TextField label="نام خودرو" value={form.name} required maxLength={80} onChange={(e) => update("name", e.target.value)} error={errorField(vehicleError, "name")} />
                <div className="vehicle-type-field">
                  <label htmlFor="vehicle-type">نوع خودرو <span>(اختیاری)</span></label>
                  <select id="vehicle-type" value={form.vehicle_type || ""} onChange={(event) => update("vehicle_type", event.target.value)}>
                    <option value="">انتخاب نوع خودرو</option>
                    {Object.entries(vehicleTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </div>
                <NumberField grouped label="ظرفیت (بسته)" value={form.capacity} onChange={(value) => update("capacity", value)} integer error={errorField(vehicleError, "capacity")} />
                <NumberField grouped integer label="هزینهٔ هر کیلومتر (تومان)" value={form.cost_per_km} onChange={(value) => update("cost_per_km", value)} error={errorField(vehicleError, "cost_per_km")} />
                <NumberField grouped integer label="هزینهٔ ثابت هر سفر (تومان)" value={form.fixed_cost} onChange={(value) => update("fixed_cost", value)} error={errorField(vehicleError, "fixed_cost")} />
              </div>
              <ErrorMessage error={vehicleError} />
              <button className="button primary" disabled={Boolean(busy)}>{busy === "vehicle" ? "در حال ذخیره…" : "ذخیرهٔ خودرو"}</button>
            </form>}
            {vehicles.length === 0
              ? <div className="empty"><Truck size={28} /><p>هنوز خودرویی ثبت نشده است.</p></div>
              : <ul className="vehicle-list">
                {vehicles.map((vehicle) => <li key={vehicle.id}>
                  <span className="feature-icon"><Truck size={20} /></span>
                  <div><strong><bdi>{fa(vehicle.name)}</bdi></strong><p>{vehicleTypes[vehicle.vehicle_type] && <>{vehicleTypes[vehicle.vehicle_type]} · </>}{decimal.format(vehicle.capacity)} بسته · {money(vehicle.cost_per_km)} بر کیلومتر · {money(vehicle.fixed_cost)} ثابت</p></div>
                  <div className="item-actions">
                    <button className="icon-button" disabled={Boolean(busy)} aria-label={`ویرایش ${fa(vehicle.name)}`} onClick={() => { setForm({ ...vehicle, capacity: String(vehicle.capacity), cost_per_km: wholeAmount(vehicle.cost_per_km), fixed_cost: wholeAmount(vehicle.fixed_cost) }); setError(null); }}><Pencil size={17} /></button>
                    <button className="icon-button" disabled={Boolean(busy)} aria-label={`حذف ${fa(vehicle.name)}`} onClick={() => setVehicleToDelete(vehicle)}><Trash2 size={17} /></button>
                  </div>
                </li>)}
              </ul>}
          </section>
          <section className="surface section-pad">
            <div className="section-heading"><div><h2>دستمزد راننده</h2><p>این نرخ برای رانندگان همهٔ خودروها اعمال می‌شود.</p></div><Coins size={23} /></div>
            <form className="stack" onSubmit={saveDriver}>
              <NumberField grouped integer label="هزینهٔ هر ساعت رانندگی (تومان)" value={driver} onChange={setDriver} error={errorField(driverError, "driver_cost_per_hour")} />
              <ErrorMessage error={driverError} />
              <button className="button primary" disabled={Boolean(busy)}>{busy === "driver" ? "در حال ذخیره…" : "ذخیرهٔ دستمزد"}</button>
            </form>
          </section>
        </div>
      )}
      <DashboardMaps />
    </main>
  );
}
