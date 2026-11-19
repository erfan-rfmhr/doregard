import { useEffect, useState } from "react";
import { api } from "./api";
import { decimal, ErrorMessage } from "./ui";

const date = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" });

export default function ResultHistory({ mapId, version, busy, onOpen }) {
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState("");

  useEffect(() => {
    let current = true;
    api(`/maps/${mapId}/results/`).then((items) => {
      if (current) {
        setResults(items);
        setError(null);
      }
    }).catch((failure) => {
      if (current) setError(failure);
    });
    return () => { current = false; };
  }, [mapId, version]);

  if (error) return <ErrorMessage error={error} />;
  if (!results) return <p className="map-help" role="status">در حال بارگذاری نتایج…</p>;
  if (results.length === 0) return <p className="map-help">برای این نقشه هنوز نتیجه‌ای ذخیره نشده است.</p>;

  return (
    <div className="result-history stack">
      <label htmlFor="saved-result">نتایج ذخیره‌شدهٔ این نقشه</label>
      <select id="saved-result" value={selected} onChange={(event) => setSelected(event.target.value)} disabled={busy}>
        <option value="">نتیجه‌ای انتخاب کنید</option>
        {results.map((result) => (
          <option key={result.id} value={result.id}>
            {date.format(new Date(result.created_at))} · {decimal.format(result.cost)} تومان
          </option>
        ))}
      </select>
      <button className="button secondary" onClick={() => onOpen(selected)} disabled={!selected || busy}>نمایش نتیجه</button>
    </div>
  );
}
