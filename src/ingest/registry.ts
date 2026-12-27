import { vrs } from "./vrs.ts";
import { wikidata } from "./wikidata.ts";
import { wikipedia } from "./wikipedia.ts";
import { history } from "./history.ts";
import { majors } from "./majors.ts";
import { steamNews } from "./steam-news.ts";
import { pandascore } from "./pandascore.ts";
import type { Provider } from "./provider.ts";

// Order matters: VRS first so Wikidata can corroborate against observed lineups.
export const providers: Provider[] = [vrs, wikidata, wikipedia, steamNews, pandascore, majors, history];
