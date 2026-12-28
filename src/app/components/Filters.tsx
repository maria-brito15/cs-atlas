import Link from "next/link";
import type { ReactNode } from "react";

type Option = string | [string, string];
export interface Field { name: string; label: string; value: string; type?: "text" | "date"; options?: Option[] }

/** A GET form, so every filtered view has its own address. `children` holds custom controls such as team pickers. */
export function Filters({ fields, path, active, children, applied = {} }: { fields: Field[]; path: string; active: boolean; children?: ReactNode; applied?: Record<string, string> }) {
  const label = (name: string, value: string) => {
    const field = fields.find((f) => f.name === name);
    const option = field?.options?.find((o) => (typeof o === "string" ? o : o[0]) === value);
    const text = option ? (typeof option === "string" ? option : option[1]) : value;
    return `${field?.label ?? name[0].toUpperCase() + name.slice(1)}: ${text}`;
  };
  const without = (name: string) => { const rest = new URLSearchParams(applied); rest.delete(name); const qs = rest.toString(); return qs ? `${path}?${qs}` : path; };
  const chips = Object.entries(applied);
  return (
    <>
    <form className="filters" action={path}>
      {children}
      {fields.map((f) => (
        <label key={`${f.name}-${f.value}`}>{f.label}
          {f.options
            ? <select name={f.name} defaultValue={f.value}>{f.options.map((o) => { const [v, t] = typeof o === "string" ? [o, o] : o; return <option key={v} value={v}>{t}</option>; })}</select>
            : <input name={f.name} type={f.type ?? "text"} defaultValue={f.value} maxLength={80} />}
        </label>
      ))}
      <button>Apply</button>
      {active && !chips.length && <Link className="button ghost" href={path}>Clear</Link>}
    </form>
    {chips.length > 0 && (
      <p className="applied">Filtered by
        {chips.map(([name, value]) => <Link key={name} href={without(name)} aria-label={`Remove filter ${label(name, value)}`}>{label(name, value)} <span aria-hidden="true">✕</span></Link>)}
        <Link className="all" href={path}>Clear all</Link>
      </p>
    )}
    </>
  );
}

/** The non-empty values, for pager links. */
export const activeParams = (values: Record<string, string>) => Object.fromEntries(Object.entries(values).filter(([, v]) => v));
