/** Team badge: initials and a stable hue. A stand-in for logos, whose image rights we do not have. */
export function badge(name: string) {
  const words = name.replace(/^team\s+/i, "").split(/[\s._-]+/).filter(Boolean);
  const initials = (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "?").slice(0, 2)).toUpperCase();
  let h = 0;
  for (const c of name.toLowerCase()) h = (h * 31 + c.codePointAt(0)!) % 360;
  return { initials, hue: h };
}

const codes = new Map<string, string>();
const names = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });
const A = "A".charCodeAt(0);
for (let i = 0; i < 26; i++) for (let j = 0; j < 26; j++) {
  const code = String.fromCharCode(A + i, A + j);
  const name = names.of(code);
  if (name && !codes.has(name)) codes.set(name, code);
}
for (const [name, code] of [["United States of America", "US"], ["People's Republic of China", "CN"], ["Russian Federation", "RU"], ["Germany", "DE"], ["Czech Republic", "CZ"], ["Turkey", "TR"], ["Kingdom of Denmark", "DK"], ["Kingdom of the Netherlands", "NL"]]) codes.set(name, code);

/** Flag emoji for a country name, or "" when the name is not recognised. */
export function flag(country: string | null | undefined): string {
  const code = country ? codes.get(country) : undefined;
  return code ? String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - A)) : "";
}
