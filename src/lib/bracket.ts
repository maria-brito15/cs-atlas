/** Round number of each bracket match: one more than the deepest match of the same bracket feeding it. */
export interface Node { id: number; label: string; previous: { match_id: number }[] }

export const side = (label: string): "lower" | "final" | "upper" => (/lower/i.test(label) ? "lower" : /grand final/i.test(label) ? "final" : "upper");

export function depths(nodes: Node[]): Map<number, number> {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const done = new Map<number, number>();
  const depth = (n: Node, seen: Set<number>): number => {
    const known = done.get(n.id);
    if (known !== undefined) return known;
    if (seen.has(n.id)) return 0; // a source error must not loop forever
    seen.add(n.id);
    const feeders = n.previous.flatMap((p) => { const f = byId.get(p.match_id); return f && side(f.label) === side(n.label) ? [depth(f, seen) + 1] : []; });
    const d = Math.max(0, ...feeders);
    done.set(n.id, d);
    return d;
  };
  nodes.forEach((n) => depth(n, new Set()));
  return done;
}
