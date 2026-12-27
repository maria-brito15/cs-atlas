export default function Loading() {
  return (
    <div role="status" aria-label="Loading">
      <span className="skeleton title" />
      <div className="panel">{Array.from({ length: 8 }, (_, i) => <span key={i} className="skeleton" />)}</div>
    </div>
  );
}
