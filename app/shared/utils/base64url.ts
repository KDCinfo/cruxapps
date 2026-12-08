// Unpadded base64url (RFC 4648, section 5), for the signed token's parts (the email updates' confirmation link:
// server/utils/signed-token.ts). In shared/ because it's pure, and the browser may need to read a token one day.

// Bytes as unpadded base64url.
export function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Null for anything that isn't unpadded base64url. atob reports bad input only by throwing, so its input is checked
// first: the right alphabet, and a length unpadded base64 can have (never 1 mod 4).
export function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[\w-]*$/.test(text) || text.length % 4 === 1) {
    return null;
  }
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

// JSON.parse reports bad text only by throwing; callers treat null as "not one of ours".
export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
