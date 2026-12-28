const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Each character's six bits by its char code; 255 for one that is not base64 (padding, a line break). */
const VALUES = new Uint8Array(128).fill(255);
for (let i = 0; i < DIGITS.length; i++) {
  VALUES[DIGITS.charCodeAt(i)] = i;
}

/** The bytes a base64 text stands for. Files are read as base64: react-native-fs has no other way to give bytes. */
export const bytesOfBase64 = (base64: string): Uint8Array => {
  const bytes = new Uint8Array(Math.floor((base64.length * 3) / 4));
  let length = 0;
  let value = 0;
  let bits = 0;
  for (let i = 0; i < base64.length; i++) {
    const digit = VALUES[base64.charCodeAt(i)] ?? 255;
    if (digit === 255) {
      continue;
    }
    // At most 2^12 here, so plain arithmetic is exact.
    value = value * 64 + digit;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      const over = 2 ** bits;
      bytes[length++] = Math.floor(value / over);
      value %= over;
    }
  }
  return bytes.subarray(0, length);
};
