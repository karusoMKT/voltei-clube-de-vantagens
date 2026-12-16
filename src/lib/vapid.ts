/**
 * Par de chaves VAPID (P-256) derivado de uma semente secreta do servidor.
 * A semente nunca sai do servidor; a chave pública pode ir para o navegador.
 */
const P = BigInt("0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff");
const N = BigInt("0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551");
const GX = BigInt("0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296");
const GY = BigInt("0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5");
const ZERO = BigInt(0), ONE = BigInt(1), TWO = BigInt(2), THREE = BigInt(3);

type Point = readonly [bigint, bigint] | null;
const mod = (a: bigint) => ((a % P) + P) % P;

function inverse(a: bigint) {
  let result = ONE, base = mod(a), e = P - TWO;
  while (e > ZERO) { if (e & ONE) result = (result * base) % P; base = (base * base) % P; e >>= ONE; }
  return result;
}

function add(p: Point, q: Point): Point {
  if (!p) return q;
  if (!q) return p;
  const [x1, y1] = p, [x2, y2] = q;
  let slope: bigint;
  if (x1 === x2) {
    if (mod(y1 + y2) === ZERO) return null;
    slope = mod(mod(THREE * x1 * x1 - THREE) * inverse(TWO * y1));
  } else slope = mod(mod(y2 - y1) * inverse(x2 - x1));
  const x3 = mod(slope * slope - x1 - x2);
  return [x3, mod(slope * (x1 - x3) - y1)];
}

function multiply(k: bigint, point: Point): Point {
  let result: Point = null, addend = point;
  while (k > ZERO) { if (k & ONE) result = add(result, addend); addend = add(addend, addend); k >>= ONE; }
  return result;
}

function toBytes32(value: bigint) {
  const out = new Uint8Array(32);
  for (let i = 31; i >= 0; i--) { out[i] = Number(value & BigInt(255)); value >>= BigInt(8); }
  return out;
}

export function base64Url(bytes: Uint8Array) {
  let s = "";
  bytes.forEach((b) => { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export type VapidPair = { publicKey: string; privateKey: string };

export async function deriveVapidKeys(seed: string): Promise<VapidPair> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`voltei-vapid:${seed}`)));
  let scalar = ZERO;
  digest.forEach((b) => { scalar = (scalar << BigInt(8)) | BigInt(b); });
  const d = (scalar % (N - ONE)) + ONE;
  const pub = multiply(d, [GX, GY]);
  if (!pub) throw new Error("Chave de notificação inválida.");
  const raw = new Uint8Array(65);
  raw[0] = 4;
  raw.set(toBytes32(pub[0]), 1);
  raw.set(toBytes32(pub[1]), 33);
  return { publicKey: base64Url(raw), privateKey: base64Url(toBytes32(d)) };
}
