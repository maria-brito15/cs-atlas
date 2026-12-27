import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
const vars = (block: string) => Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
const lum = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

test("AC-1802 every theme keeps text readable", () => {
  const base = vars(/^:root \{([\s\S]*?)\n\}/m.exec(css)![1]);
  const themes = [...css.matchAll(/:root\[data-theme="(\w+)"\] \{([^}]*)\}/g)];
  assert.equal(themes.length, 6);
  for (const [name, t] of [["dark", base], ...themes.map((m) => [m[1], { ...base, ...vars(m[2]) }] as const)] as const)
    for (const fg of ["text", "dim", "accent", "win", "live", "loss"])
      for (const bg of ["bg", "panel", "raised"])
        assert.ok(ratio(t[fg], t[bg]) >= 4.5, `${name}: --${fg} on --${bg} is ${ratio(t[fg], t[bg]).toFixed(2)}`);
});
