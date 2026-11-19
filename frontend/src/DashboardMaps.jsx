import { useCallback, useEffect, useState } from "react";
import { MapPin, Trash2 } from "lucide-react";
import { api } from "./api";
import { fa } from "./lib/utils";
import { DeleteMapDialog, ErrorMessage, SuccessToast } from "./ui";

export default function DashboardMaps() {
  const [maps, setMaps] = useState(null);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);
  const clearMessage = useCallback(() => setMessage(""), []);

  useEffect(() => {
    let active = true;
    setError(null);
    api("/maps/").then((items) => {
      if (active) setMaps(items);
    }).catch((failure) => {
      if (active) setError(failure);
    });
    return () => { active = false; };
  }, [attempt]);

  async function removeMap() {
    const map = pending;
    setPending(null);
    setBusy(true);
    setError(null);
    setMessage("");
    try {
      await api(`/maps/${map.id}/`, { method: "DELETE" });
      setMaps((items) => items.filter((item) => item.id !== map.id));
      setMessage("نقشه حذف شد.");
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  return <section className="surface section-pad dashboard-maps">
    <h2>نقشه‌های ذخیره‌شده</h2>
    {pending && <DeleteMapDialog map={pending} onCancel={() => setPending(null)} onConfirm={removeMap} />}
    {message && <SuccessToast message={message} onDismiss={clearMessage} />}
    {error && <ErrorMessage error={error} />}
    {!maps ? error
      ? <button className="button secondary" onClick={() => setAttempt(attempt + 1)}>تلاش دوباره</button>
      : <p className="map-help" role="status">در حال بارگذاری نقشه‌ها…</p>
      : maps.length ? <ul className="profile-maps">
        {maps.map((map) => <li className="saved-map-row" key={map.id}>
          <a className="profile-map" href={`/planner?map=${map.id}`}><MapPin size={18} /><bdi>{fa(map.name)}</bdi></a>
          <button className="icon-button delete-map" type="button" disabled={busy} aria-label={`حذف نقشهٔ ${fa(map.name)}`} onClick={() => setPending(map)}><Trash2 size={17} /></button>
        </li>)}
      </ul> : <p className="map-help">هنوز نقشه‌ای ذخیره نکرده‌اید.</p>}
  </section>;
}
