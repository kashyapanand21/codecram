import { describe, it, expect } from 'vitest';
import { decodeText, looksBinary } from '../lib/binary';
import { readEntry } from '../lib/read';
import { entry } from './helpers';

const bytes = (...b: number[]) => new Uint8Array(b);

describe('looksBinary', () => {
  it('catches common binary extensions, whatever their case', () => {
    for (const f of ['photo.jpg', 'scan.PDF', 'a/icon.png', 'archive.zip', 'photo.heic', 'clip.mkv']) expect(looksBinary(f)).toBe(true);
  });
  it('leaves code, dotfiles and extensionless files alone', () => {
    for (const f of ['index.ts', 'README.md', 'data.json', 'Dockerfile', '.db', 'zip']) expect(looksBinary(f)).toBe(false);
  });
});

describe('decodeText', () => {
  it('detects binary content by its zero bytes', () => expect(decodeText(bytes(1, 2, 0, 4))).toBeNull());
  it('reads UTF-8 and drops the byte-order mark', () => expect(decodeText(bytes(0xef, 0xbb, 0xbf, 0x68, 0x69))).toBe('hi'));
  it('reads UTF-16, which PowerShell writes', () => expect(decodeText(bytes(0xff, 0xfe, 0x68, 0, 0x69, 0))).toBe('hi'));
  it('falls back to Western encoding', () => expect(decodeText(bytes(0x63, 0x61, 0x66, 0xe9))).toBe('café'));
  it('treats an empty file as text', () => expect(decodeText(bytes())).toBe(''));
});

describe('readEntry', () => {
  it('reads .ts files even though Windows labels them as video', async () => {
    const r = await readEntry(entry('src/index.ts', 'export {}', 'video/vnd.dlna.mpeg-tts'));
    expect(r).toEqual({ status: 'text', text: 'export {}' });
  });
  it('spots a real MPEG .ts video by content', async () => {
    expect(await readEntry(entry('clip.ts', bytes(0x47, 0x40, 0, 0x10)))).toEqual({ status: 'binary' });
  });
  it('reports unreadable files instead of throwing', async () => {
    const e = entry('a.ts');
    e.file!.arrayBuffer = () => Promise.reject(new DOMException('locked', 'NotReadableError'));
    expect(await readEntry(e)).toEqual({ status: 'unreadable' });
  });
});
