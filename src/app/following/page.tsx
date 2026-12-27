import { MyFeed } from "../components/Client.tsx";
import { PageHead } from "../components/ui.tsx";

export const metadata = { title: "Following" };

export default function Following() {
  return (
    <>
      <PageHead title="Following" lead={<span>Your teams and players, in one place. Saved in this browser only.</span>} />
      <MyFeed />
    </>
  );
}
