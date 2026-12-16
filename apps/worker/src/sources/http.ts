import type { FetchLike } from "./types";

const USER_AGENT = "BultenBot/0.1";
const TIMEOUT_MS = 20_000;

/** Zaman aşımlı, kimliği belli bir HTTP isteği. Başarısız durumlar hata fırlatır; yeniden denemeyi kuyruk yapar. */
export async function fetchText(fetchFn: FetchLike, url: string, accept: string): Promise<string> {
  const response = await fetchFn(url, {
    headers: { "user-agent": USER_AGENT, accept },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    redirect: "follow",
  });
  if (!response.ok) {
    throw new Error(`${url} isteği ${response.status} döndü`);
  }
  return response.text();
}

export async function fetchJson<T>(fetchFn: FetchLike, url: string): Promise<T> {
  return JSON.parse(await fetchText(fetchFn, url, "application/json")) as T;
}
