import { MAX_FILE_BYTES } from "./limits";

// Both ends check the container. Only the browser decodes pixels, in image context.
export function validPng(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 4 * Math.ceil(MAX_FILE_BYTES / 3)
    || value.length % 4 || !/^iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(value)) return false;
  const data = atob(value);
  if (data.length > MAX_FILE_BYTES || btoa(data) !== value) return false;
  const bytes = Uint8Array.from(data, c => c.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  let pixels = false;
  for (let pos = 8; pos + 12 <= bytes.length;) {
    const length = view.getUint32(pos);
    const end = pos + 8 + length;
    if (end + 4 > bytes.length) return false;
    const type = data.slice(pos + 4, pos + 8);
    if (pos === 8) {
      if (type !== "IHDR" || length !== 13) return false;
      for (const size of [view.getUint32(16), view.getUint32(20)]) {
        if (!size || size > 1024) return false;
      }
    } else if (type === "IHDR" || type === "acTL") return false;
    let crc = -1;
    for (let i = pos + 4; i < end; i++) {
      crc ^= bytes[i];
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    if ((~crc >>> 0) !== view.getUint32(end)) return false;
    if (type === "IDAT" && length) pixels = true;
    if (type === "IEND") return pixels && !length && end + 4 === bytes.length;
    pos = end + 4;
  }
  return false;
}
