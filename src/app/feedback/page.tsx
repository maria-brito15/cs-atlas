import { redirect } from "next/navigation";
import { KINDS, saveFeedback } from "../../lib/feedback.ts";
import { str, type Search } from "../../lib/params.ts";
import { PageHead, Panel, Source } from "../components/ui.tsx";

export const metadata = { title: "Feedback and suggestions" };

async function send(form: FormData) {
  "use server";
  const get = (k: string) => String(form.get(k) ?? "");
  const result = await saveFeedback({ kind: get("kind"), message: get("message"), contact: get("contact"), website: get("website") });
  redirect(`/feedback?result=${result}`);
}

export default async function Feedback({ searchParams }: { searchParams: Search }) {
  const q = await searchParams;
  const result = str(q.result);
  return (
    <>
      <PageHead title="Feedback and suggestions" lead={<span>Missing something, or saw a mistake? Tell us.</span>} />
      {result === "sent" && <p className="notice" role="status">Thank you, your message was saved.</p>}
      {result === "short" && <p className="notice warn" role="alert">Please write at least 10 characters.</p>}
      {result === "full" && <p className="notice warn" role="alert">We received too many messages today. Please try again tomorrow.</p>}
      <Panel title="Your message">
        <form action={send} className="stack">
          <label>What is it about?<select name="kind" defaultValue={str(q.kind) || "suggestion"}>{Object.entries(KINDS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
          <label>Message<textarea name="message" required minLength={10} maxLength={2000} rows={7} placeholder="What should be better, added or fixed?" /></label>
          <label>Contact (optional)<input name="contact" maxLength={120} placeholder="Only if you want a reply" /></label>
          <label className="hp" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
          <button>Send</button>
        </form>
        <Source>We keep your message, the time and the contact only if you give one.</Source>
      </Panel>
    </>
  );
}
