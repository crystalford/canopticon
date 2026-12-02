// IndexNow — one POST per publish, telling Bing, DuckDuckGo, Yandex (and
// whoever else honours the protocol) that a URL changed. Google does not
// take it; the sitemap covers Google.
//
// Inert by design when `INDEXNOW_KEY` is unset: the call returns a stated
// reason and sends nothing, so an unconfigured deploy is quiet rather than
// half-working. The key is proved by serving it at `/<key>.txt` — see
// public/routes.ts — which is why `keyLocation` points there.

export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
/** Tried in order until one accepts. Any one shares what it is told with the
 *  others, so the first success is enough. The shared endpoint answered 429
 *  to this Worker on its first day (2026-12-02) while the same request from
 *  elsewhere was accepted, so the engines' own endpoints stand behind it. */
export const INDEXNOW_ENDPOINTS = [
  INDEXNOW_ENDPOINT,
  "https://www.bing.com/indexnow",
  "https://yandex.com/indexnow",
];
export const INDEXNOW_HOST = "canopticon.com";

export interface IndexNowEnv {
  INDEXNOW_KEY?: string;
}

export interface IndexNowBody {
  host: string;
  key: string;
  keyLocation: string;
  urlList: string[];
}

export type IndexNowResult =
  | { sent: true; status: number; urls: string[]; endpoint?: string }
  | { sent: false; reason: string };

/** The key, or null when the deploy has none configured. */
export function indexNowKey(env: unknown): string | null {
  const key = (env as IndexNowEnv | null | undefined)?.INDEXNOW_KEY?.trim();
  // IndexNow keys are 8–128 hex/alnum characters; a malformed value would be
  // served at /<key>.txt and rejected upstream, so treat it as unset.
  return key && /^[A-Za-z0-9-]{8,128}$/.test(key) ? key : null;
}

export function indexNowKeyLocation(key: string): string {
  return `https://${INDEXNOW_HOST}/${key}.txt`;
}

/** The request body, absolute URLs only. Exported so a test can check it
 *  without sending anything. */
export function indexNowBody(key: string, urls: string[]): IndexNowBody {
  const urlList = [...new Set(urls)]
    .map((u) =>
      u.startsWith("http") ? u : `https://${INDEXNOW_HOST}${u.startsWith("/") ? "" : "/"}${u}`,
    )
    .filter((u) => u.startsWith(`https://${INDEXNOW_HOST}/`));
  return { host: INDEXNOW_HOST, key, keyLocation: indexNowKeyLocation(key), urlList };
}

/**
 * Ping IndexNow with the given URLs. Never throws: a failed ping is a lost
 * hint to a search engine, not a failed publish.
 */
export async function pingIndexNow(
  env: unknown,
  urls: string[],
  fetchImpl: typeof fetch = fetch,
): Promise<IndexNowResult> {
  const key = indexNowKey(env);
  if (!key) {
    console.log("indexnow: INDEXNOW_KEY not set; nothing sent");
    return { sent: false, reason: "INDEXNOW_KEY not set" };
  }
  const body = indexNowBody(key, urls);
  if (!body.urlList.length) return { sent: false, reason: "no urls" };
  try {
    let status = 0;
    let endpoint = INDEXNOW_ENDPOINT;
    for (const url of INDEXNOW_ENDPOINTS) {
      endpoint = url;
      const res = await fetchImpl(url, {
        method: "POST",
        headers: { "content-type": "application/json; charset=utf-8" },
        body: JSON.stringify(body),
      });
      status = res.status;
      if (status < 400) break;
      console.log(`indexnow: ${status} from ${url}`);
    }
    return { sent: true, status, urls: body.urlList, endpoint };
  } catch (err) {
    console.log(`indexnow: ${(err as Error).message}`);
    return { sent: false, reason: (err as Error).message };
  }
}
