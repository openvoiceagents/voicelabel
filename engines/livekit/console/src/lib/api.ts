// The pages' calls to the console's own API. Errors come back as text for the person.
export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown } = {}): Promise<Result<T>> {
  const res = await fetch(path, {
    method: init.method ?? "GET",
    headers: init.body === undefined ? undefined : { "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  }).catch(() => null);
  if (!res) return { ok: false, error: "Could not reach the server. Check your connection and try again." };
  if (!res.ok) {
    const detail = (await res.json().catch(() => null))?.detail;
    return { ok: false, error: typeof detail === "string" ? detail : `The server answered ${res.status}. Try again.` };
  }
  return { ok: true, data: (res.status === 204 ? null : await res.json()) as T };
}
