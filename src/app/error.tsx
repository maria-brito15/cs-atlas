"use client";
export default function Error({ reset }: { reset: () => void }) {
  return <div className="state" role="alert"><h1>Something went wrong</h1><p>The data could not be loaded. Check that the database is running.</p><button onClick={reset}>Try again</button></div>;
}
