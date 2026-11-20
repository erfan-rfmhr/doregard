import { useEffect, useRef, useState } from "react";
import { api } from "./api";
import { TextField } from "./ui";

export default function PlaceSearch({ onSelect, disabled }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const sequence = useRef(0);

  useEffect(() => {
    const current = ++sequence.current;
    setResults(null);
    setError("");
    setLoading(false);
    if (query.trim().length < 3) return;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await api(`/places/?q=${encodeURIComponent(query.trim())}`);
        if (current === sequence.current) setResults(data);
      } catch (failure) {
        if (current === sequence.current) setError(failure.message);
      } finally {
        if (current === sequence.current) setLoading(false);
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [query]);

  return <div className="place-search">
    <TextField label="جست‌وجوی مکان" type="search" value={query} maxLength={200} disabled={disabled} placeholder="نام مکان یا آدرس" onChange={(event) => setQuery(event.target.value)} />
    {loading && <p role="status">در حال جست‌وجو…</p>}
    {error && <p role="alert" className="error">{error}</p>}
    {results && (results.results.length ? <>
      <ul className="place-results">{results.results.map((place, index) => <li key={index}>
        <button type="button" disabled={disabled} onClick={() => { onSelect(place); setQuery(""); }}>{place.label}</button>
      </li>)}</ul>
      {results.provider === "locationiq" ? <a href="https://locationiq.com" target="_blank" rel="noreferrer">Search by LocationIQ.com</a> : <span>جست‌وجو با Geoapify و داده‌های OpenStreetMap</span>}
    </> : <p role="status">مکانی پیدا نشد.</p>)}
  </div>;
}
