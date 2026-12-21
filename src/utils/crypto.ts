/**
 * 暖阳童话庄园 · 纯本地 PIN 安全哈希（零依赖、零 WebCrypto）
 * ============================================================================
 * 老 iPad 局域网 HTTP 兼容红线：
 * - 严禁依赖浏览器 WebCrypto 的 SubtleCrypto 接口（非 HTTPS 的局域网 IP 下不可用）。
 * - 这里使用纯 JS 多轮加盐 FNV-1a 混合派生 128bit 十六进制摘要，
 *   足以防止明文 PIN 落盘，且在 iPadOS 15 Safari 上同步毫秒级完成。
 * ============================================================================
 */

const LOCAL_SALT = 'kids-checkin-manor::local-salt::v1';
const PIN_HASH_PREFIX = 'kcm1$';
const ANSWER_HASH_PREFIX = 'kca1$';
const HASH_ROUNDS = 1024;

function fnv1a(input: string, seed: number): number {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function deriveDigestHex(seedText: string): string {
  let a = 0x811c9dc5;
  let b = 0x9e3779b9;
  let c = 0x85ebca6b;
  let d = 0xc2b2ae35;
  let state = seedText;

  for (let round = 0; round < HASH_ROUNDS; round += 1) {
    const chunk = `${state}|${round}|${LOCAL_SALT}`;
    a = fnv1a(chunk, a ^ 0x1b873593);
    b = fnv1a(`${chunk}#b`, b ^ a);
    c = fnv1a(`${chunk}#c`, c ^ b);
    d = fnv1a(`${chunk}#d`, d ^ c);
    state = `${a.toString(16)}:${b.toString(16)}:${c.toString(16)}:${d.toString(16)}`;
  }

  return [a, b, c, d].map((part) => part.toString(16).padStart(8, '0')).join('');
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/** 计算 4 位 PIN 的本地加盐哈希（输出形如 kcm1$<32位十六进制>） */
export function hashPin(pin: string): string {
  const normalized = pin.trim();
  return `${PIN_HASH_PREFIX}${deriveDigestHex(`pin:${normalized}`)}`;
}

/** 校验 PIN 是否与已存哈希一致（纯本地、恒定时间比较） */
export function verifyPin(pin: string, hash: string): boolean {
  if (typeof hash !== 'string' || hash.length === 0) return false;
  return safeEqual(hashPin(pin), hash);
}

/** 计算找回安全问题答案的本地加盐哈希（忽略首尾空格与大小写） */
export function hashSecurityAnswer(answer: string): string {
  const normalized = answer.trim().toLowerCase();
  return `${ANSWER_HASH_PREFIX}${deriveDigestHex(`answer:${normalized}`)}`;
}

/** 校验找回安全问题答案 */
export function verifySecurityAnswer(answer: string, hash: string | null): boolean {
  if (!hash) return false;
  return safeEqual(hashSecurityAnswer(answer), hash);
}
