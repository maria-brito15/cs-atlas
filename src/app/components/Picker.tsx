"use client";
import { useEffect, useId, useState } from "react";

interface Hit { slug: string; name: string; logo: string | null; hint: string | null }

/** Type part of a name, pick from the list. Submits the chosen slug, or the typed text if nothing was picked. */
export function Picker({ name, label, type, initial = "", initialText = "", onPick }: { name: string; label: string; type: "team" | "player"; initial?: string; initialText?: string; onPick?: (hit: { slug: string; name: string }) => void }) {
  const id = useId();
  const [text, setText] = useState(initialText);
  const [slug, setSlug] = useState(initial);
  const [hits, setHits] = useState<Hit[]>([]);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);

  useEffect(() => {
    if (!open || !text.trim()) return setHits([]);
    const stop = new AbortController();
    const wait = setTimeout(() => {
      fetch(`/api/suggest?${new URLSearchParams({ type, q: text })}`, { signal: stop.signal })
        .then((r) => (r.ok ? r.json() : [])).then((l) => { setHits(l); setAt(0); }).catch(() => {});
    }, 150);
    return () => { clearTimeout(wait); stop.abort(); };
  }, [text, type, open]);

  const pick = (h: Hit) => { setOpen(false); if (onPick) { setText(""); setSlug(""); return onPick(h); } setText(h.name); setSlug(h.slug); };
  const shown = open && hits.length > 0;
  return (
    <label className="picker">{label}
      <input type="hidden" name={name} value={slug || text} />
      <input value={text} maxLength={80} autoComplete="off" role="combobox" aria-expanded={shown} aria-controls={id} aria-autocomplete="list"
        aria-activedescendant={shown ? `${id}-${at}` : undefined} placeholder={`Type a ${type} name…`}
        onChange={(e) => { setText(e.target.value); setSlug(""); setOpen(true); }}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
          if (!shown) return;
          if (e.key === "ArrowDown") { e.preventDefault(); setAt((at + 1) % hits.length); }
          if (e.key === "ArrowUp") { e.preventDefault(); setAt((at + hits.length - 1) % hits.length); }
          if (e.key === "Enter") { e.preventDefault(); pick(hits[at]); }
        }} />
      <ul id={id} role="listbox" hidden={!shown}>
        {hits.map((h, i) => (
          <li key={h.slug} id={`${id}-${i}`} role="option" aria-selected={i === at} onMouseDown={(e) => { e.preventDefault(); pick(h); }}>
            {h.logo ? <img src={h.logo} alt="" width={22} height={22} /> : <span aria-hidden="true">{h.name.slice(0, 2).toUpperCase()}</span>}
            <b>{h.name}</b>{h.hint && <small>{h.hint}</small>}
          </li>
        ))}
      </ul>
    </label>
  );
}
