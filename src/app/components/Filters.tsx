import Link from "next/link";
import type { ReactNode } from "react";

type Option = string | [string, string];
export interface Field { name: string; label: string; value: string; type?: "text" | "date"; options?: Option[] }

/** A GET form, so every filtered view has its own address. `children` holds custom controls such as team pickers. */
export function Filters({ fields, path, active, children }: { fields: Field[]; path: string; active: boolean; children?: ReactNode }) {
  return (
    <form className="filters" action={path}>
      {children}
      {fields.map((f) => (
        <label key={`${f.name}-${f.value}`}>{f.label}
          {f.options
            ? <select name={f.name} defaultValue={f.value}>{f.options.map((o) => { const [v, t] = typeof o === "string" ? [o, o] : o; return <option key={v} value={v}>{t}</option>; })}</select>
            : <input name={f.name} type={f.type ?? "text"} defaultValue={f.value} maxLength={80} />}
        </label>
      ))}
      <button>Filter</button>
      {active && <Link className="button" href={path}>Clear</Link>}
    </form>
  );
}

/** The non-empty values, for pager links. */
export const activeParams = (values: Record<string, string>) => Object.fromEntries(Object.entries(values).filter(([, v]) => v));
