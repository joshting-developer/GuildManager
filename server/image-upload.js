import { MAX_IMAGE_BYTES } from '../src/domain/battle-records.js';

export function decodeImage(input, invalid) {
  if (
    !input || !['image/png', 'image/jpeg', 'image/webp'].includes(input.mimeType) ||
    typeof input.base64 !== 'string' ||
    input.base64.length > Math.ceil(MAX_IMAGE_BYTES / 3) * 4 ||
    input.base64.length % 4 !== 0 ||
    !/^[A-Za-z0-9+/]*={0,2}$/.test(input.base64)
  )
    throw invalid('圖片只支援 PNG、JPEG、WebP');
  const bytes = Buffer.from(input.base64, 'base64');
  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES)
    throw invalid('圖片不可為空或超過 4 MB');
  const valid =
    input.mimeType === 'image/png'
      ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : input.mimeType === 'image/jpeg'
        ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
        : bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP';
  if (!valid) throw invalid('圖片內容與格式不符');
  return bytes;
}
