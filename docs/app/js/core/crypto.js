/* Small cryptography helpers shared by the teacher app and the admin console. Nothing here touches stored records. */
const ITER = 600000, te = new TextEncoder(), S = () => crypto.subtle;
export const rand = (n) => crypto.getRandomValues(new Uint8Array(n));
export const b64 = (u) => { u = new Uint8Array(u); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
export const unb64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const AL = 'abcdefghijkmnpqrstuvwxyz23456789';
export const newId = () => Array.from(rand(12), b => AL[b % AL.length]).join('');
export async function stretch(secret, salt, bits = 256, iter = ITER) {
  const k = await S().importKey('raw', te.encode(secret.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await S().deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, k, bits));
}
export const aes = (raw, use = ['encrypt', 'decrypt'], ex = false) => S().importKey('raw', raw, 'AES-GCM', ex, use);
