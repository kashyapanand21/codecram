const BINARY_EXT = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'ico', 'bmp', 'tiff', 'tif', 'heic', 'heif', 'avif', 'psd', 'ai',
  'pdf', 'zip', 'tar', 'gz', 'tgz', 'bz2', 'xz', 'rar', '7z', 'iso', 'dmg',
  'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
  'woff', 'woff2', 'ttf', 'eot', 'otf',
  'mp4', 'mov', 'mp3', 'wav', 'flac', 'ogg', 'webm', 'mkv', 'avi',
  'exe', 'dll', 'so', 'dylib', 'class', 'jar', 'wasm', 'apk', 'pyc', 'o', 'a', 'lib', 'pdb', 'bin',
  'sqlite', 'sqlite3', 'db',
]);

/**
 * Cheap check by extension, so obvious binaries are never read at all.
 *
 * Deliberately ignores File.type: the browser takes it from the operating
 * system, and Windows reports `.ts` as "video/vnd.dlna.mpeg-tts". Trusting it
 * silently dropped every TypeScript file. Anything the list misses is caught
 * by decodeText() looking at the real bytes.
 */
export function looksBinary(path: string): boolean {
  const name = path.split('/').pop() ?? '';
  const dot = name.lastIndexOf('.');
  return dot > 0 && BINARY_EXT.has(name.slice(dot + 1).toLowerCase());
}

const SNIFF_BYTES = 8000;

/** Decodes file bytes to text, or returns null when the content is binary. */
export function decodeText(bytes: Uint8Array): string | null {
  // UTF-16 is full of zero bytes, so check its marker first. Windows
  // PowerShell writes UTF-16 whenever you use `>`.
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);

  const sample = bytes.subarray(0, SNIFF_BYTES);
  let control = 0;
  for (const b of sample) {
    if (b === 0) return null; // same rule git uses
    if (b < 9 || (b > 13 && b < 32 && b !== 27)) control++;
  }
  if (control > sample.length * 0.1) return null;

  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes); // older Western-encoded source
  }
}
