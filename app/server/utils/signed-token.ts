// Small signed tokens: `<version>.<payload>.<signature>`, the payload JSON in base64url and the signature
// HMAC-SHA-256 over `<version>.<payload>` under a runtime secret. Signed, not encrypted: anyone holding one can read
// it, and only the server can make one. Each kind of token has its own version prefix, its own secret and a
// purpose inside its payload, so one kind can never pass for another. Web Crypto, so the Worker and the tests
// (Node) agree. Used by the email updates' confirmation link (updates-token.ts). (From the Singing Orrery's.)

import { fromBase64Url, parseJson, toBase64Url } from '../../shared/utils/base64url';

function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { hash: 'SHA-256', name: 'HMAC' }, false, ['sign', 'verify']);
}

// What the signature covers: the version and the encoded payload, exactly as they appear in the token.
const signedPart = (version: string, payload: string) => new TextEncoder().encode(`${version}.${payload}`);

/**
 * Makes a token.
 * @param version - Its prefix ("v1" for a confirmation link).
 * @param payload - What it says, as JSON.
 * @param secret - The signing secret.
 * @returns The token.
 */
export async function signToken(version: string, payload: object, secret: string): Promise<string> {
  const encoded = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(secret), signedPart(version, encoded)));
  return `${version}.${encoded}.${toBase64Url(signature)}`;
}

/**
 * Checks a token's shape and signature (crypto.subtle.verify compares in constant time), and only then reads what
 * it says. The caller checks the payload against its own schema.
 * @param token - The token, untrusted.
 * @param version - The prefix it must have.
 * @param secret - The signing secret.
 * @returns Its payload (parsed JSON, not yet checked), or null if it isn't a token this secret signed.
 */
export async function verifyToken(token: string, version: string, secret: string): Promise<unknown> {
  const [prefix, encoded = '', signatureText = '', ...rest] = token.split('.');
  const signature = fromBase64Url(signatureText);
  const payload = fromBase64Url(encoded);
  if (prefix !== version || rest.length > 0 || !signature || !payload || encoded === '') {
    return null;
  }
  if (!(await crypto.subtle.verify('HMAC', await hmacKey(secret), signature, signedPart(version, encoded)))) {
    return null;
  }
  return parseJson(new TextDecoder().decode(payload));
}
