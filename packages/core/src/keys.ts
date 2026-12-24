/** Tokens, and the marks by which they are known. Only the marks are kept. */

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");

export const token = (bytes = 32): string => base64url(crypto.getRandomValues(new Uint8Array(bytes)));

export const hash = async (words: string): Promise<Uint8Array> =>
  new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(words)));

/** The challenge that goes ahead of a verifier (RFC 7636). */
export const challengeOf = async (verifier: string): Promise<string> => base64url(await hash(verifier));

export const same = (a: string, b: string): boolean => {
  let different = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) different |= a.charCodeAt(i) ^ (b.charCodeAt(i % (b.length || 1)) || 0);
  return different === 0;
};
