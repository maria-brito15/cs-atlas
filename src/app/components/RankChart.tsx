/** Single series, position 1 on top. Each point has a native tooltip; the table below is the accessible view. */
export function RankChart({ points }: { points: { as_of: string; position: number; points: number }[] }) {
  const W = 640, H = 180, L = 36, R = 44, T = 10, B = 22;
  const t = points.map((p) => Date.parse(p.as_of));
  const worst = Math.max(...points.map((p) => p.position), 5);
  const x = (i: number) => L + ((t[i] - t[0]) / Math.max(t.at(-1)! - t[0], 1)) * (W - L - R);
  const y = (pos: number) => T + ((pos - 1) / (worst - 1)) * (H - T - B);
  const last = points.length - 1;
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Global ranking position from ${points[0].as_of} to ${points[last].as_of}; latest ${points[last].position}`}>
        {[1, Math.round((worst + 1) / 2), worst].map((v) => (
          <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} /><text x={L - 6} y={y(v) + 4} textAnchor="end">#{v}</text></g>
        ))}
        <polyline points={points.map((p, i) => `${x(i)},${y(p.position)}`).join(" ")} />
        {points.map((p, i) => (
          <circle key={p.as_of} cx={x(i)} cy={y(p.position)} r={i === last ? 4 : 7} className={i === last ? "end" : "hit"}>
            <title>{`${p.as_of}: #${p.position}, ${p.points} points`}</title>
          </circle>
        ))}
        <text x={x(last) + 8} y={y(points[last].position) + 4}>#{points[last].position}</text>
        <text x={L} y={H - 4}>{points[0].as_of}</text><text x={W - R} y={H - 4} textAnchor="end">{points[last].as_of}</text>
      </svg>
      <details><summary>Data table</summary>
        <table><thead><tr><th>Date</th><th>Position</th><th>Points</th></tr></thead>
          <tbody>{[...points].reverse().map((p) => <tr key={p.as_of}><td>{p.as_of}</td><td>{p.position}</td><td>{p.points}</td></tr>)}</tbody></table>
      </details>
    </figure>
  );
}
