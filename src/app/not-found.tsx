import Link from "next/link";
export default function NotFound() {
  return <div className="state"><h1>Not found</h1><p>No record at this address.</p><p><Link className="button primary" href="/search">Search the database</Link> <Link className="button" href="/">Home</Link></p></div>;
}
