import Link from "next/link";
export default function NotFound() {
  return <><h1>Not found</h1><p>No record at this address. <Link href="/search">Search the database</Link>.</p></>;
}
