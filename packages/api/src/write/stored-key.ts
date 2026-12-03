// The Anthropic API key the author pastes on /admin/claude — an alternative
// to the ANTHROPIC_API_KEY secret, which needs GitHub and a redeploy.
//
// Stored encrypted in D1 (operator_secrets, migration 0071): AES-GCM with a
// key derived from SESSION_SECRET, a Worker secret that never leaves
// Cloudflare, so a copy of the database alone does not reveal it. No page
// ever shows more than its last four characters. Loaded into a short
// per-isolate cache on each operator request (loadStoredKey), so the
// synchronous claudeRoute() can see it.

import type { Env } from "../env";
import { one, run } from "../lib/d1";

const NAME = "anthropic_api_key";
const TTL_MS = 60_000;

let cache: { key: string | null; hint: string | null; at: number } | null = null;

const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function cryptoKey(secret: string): Promise<CryptoKey> {
  const raw = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${secret}\u0000canopticon:anthropic-key`),
  );
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

/** The pasted key, if one is stored and readable; null otherwise. */
export function storedKey(): string | null {
  return cache?.key ?? null;
}

/** Its last four characters, for the page. */
export function storedKeyHint(): string | null {
  return cache?.hint ?? null;
}

/** One named secret from operator_secrets, decrypted. `value` is null when
 *  nothing is stored or SESSION_SECRET changed since it was saved (then the
 *  hint still comes back, so a page can say a key is stored but unreadable). */
export async function getSecret(
  env: Env,
  name: string,
): Promise<{ value: string | null; hint: string | null }> {
  const row = await one<{ ciphertext: string; iv: string; hint: string }>(
    env.DB,
    "SELECT ciphertext, iv, hint FROM operator_secrets WHERE name = ?",
    [name],
  ).catch(() => null);
  if (!row || !env.SESSION_SECRET) return { value: null, hint: null };
  try {
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: unb64(row.iv) },
      await cryptoKey(env.SESSION_SECRET),
      unb64(row.ciphertext),
    );
    return { value: new TextDecoder().decode(plain), hint: row.hint };
  } catch {
    return { value: null, hint: row.hint };
  }
}

/** Store one named secret, encrypted. `hint` is the only part a page shows. */
export async function putSecret(
  env: Env,
  name: string,
  value: string,
  hint: string,
): Promise<SaveResult> {
  if (!env.SESSION_SECRET)
    return {
      ok: false,
      reason: "The site has no SESSION_SECRET to encrypt it with. Nothing was saved.",
    };
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await cryptoKey(env.SESSION_SECRET),
    new TextEncoder().encode(value),
  );
  await run(
    env.DB,
    `INSERT INTO operator_secrets (name, ciphertext, iv, hint, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(name) DO UPDATE SET ciphertext = excluded.ciphertext, iv = excluded.iv,
         hint = excluded.hint, updated_at = excluded.updated_at`,
    [name, b64(new Uint8Array(sealed)), b64(iv), hint, new Date().toISOString()],
  );
  return { ok: true };
}

export async function dropSecret(env: Env, name: string): Promise<void> {
  await run(env.DB, "DELETE FROM operator_secrets WHERE name = ?", [name]);
}

/** Read the stored key into the cache, at most once a minute (or now). */
export async function loadStoredKey(env: Env, force = false): Promise<void> {
  if (!force && cache && Date.now() - cache.at < TTL_MS) return;
  // SESSION_SECRET changed since it was saved: the key cannot be read, so
  // it is as good as not set. The page says so (hint, no key).
  const got = await getSecret(env, NAME);
  cache = { key: got.value, hint: got.hint, at: Date.now() };
}

export type SaveResult = { ok: true } | { ok: false; reason: string };

/** Store a pasted key, encrypted. Refuses what is plainly not a key. */
export async function saveStoredKey(env: Env, input: string): Promise<SaveResult> {
  const key = input.trim();
  if (!/^sk-ant-[A-Za-z0-9_-]{20,}$/.test(key))
    return {
      ok: false,
      reason:
        "That does not look like an Anthropic API key (they start sk-ant-). Nothing was saved.",
    };
  const saved = await putSecret(env, NAME, key, key.slice(-4));
  if (!saved.ok) return saved;
  await loadStoredKey(env, true);
  return { ok: true };
}

export async function forgetStoredKey(env: Env): Promise<void> {
  await dropSecret(env, NAME);
  cache = { key: null, hint: null, at: Date.now() };
}
