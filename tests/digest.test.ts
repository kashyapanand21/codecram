import { describe, it, expect } from 'vitest';
import { generateDigest } from '../lib/digest';
import { countTokens } from '../lib/tokens';
import { entry } from './helpers';

const opts = { maxFileSizeBytes: 1_000_000 };

describe('generateDigest', () => {
  it('contains the tree and every text file', async () => {
    const r = await generateDigest([entry('p/b.ts', 'foo bar'), entry('p/a.ts', 'hello world')], opts);
    expect(r.text).toContain('DIRECTORY STRUCTURE');
    expect(r.text.indexOf('FILE: p/a.ts')).toBeLessThan(r.text.indexOf('FILE: p/b.ts'));
    expect(r.fileCount).toBe(2);
    expect(r.perFile.every((f) => f.tokens > 0)).toBe(true);
  });

  it('skips binaries, by extension or content, and oversized files, saying why', async () => {
    const r = await generateDigest(
      [entry('ok.ts', 'const x = 1;'), entry('logo.png', 'png-bytes'), entry('blob.dat', new Uint8Array([7, 0, 7])), entry('big.ts', 'y'.repeat(50))],
      { maxFileSizeBytes: 40 }
    );
    expect(r.fileCount).toBe(1);
    expect(r.skipped).toEqual(expect.arrayContaining([
      { path: 'logo.png', reason: 'binary' }, { path: 'blob.dat', reason: 'binary' }, { path: 'big.ts', reason: 'too large' },
    ]));
    expect(r.text).not.toContain('png-bytes');
    expect(r.text).toContain('big.ts (not included: too large)');
  });

  it('writes Markdown with language tags and fences that survive nested code blocks', async () => {
    const r = await generateDigest([entry('a.py', 'print(1)'), entry('README.md', 'x\n```js\n1\n```\n')], { ...opts, format: 'markdown' });
    expect(r.text).toContain('## a.py\n\n```python\nprint(1)\n```');
    expect(r.text).toContain('````markdown\nx\n```js\n1\n```\n````');
  });

  it('reports a total close to tokenizing the finished text', async () => {
    const r = await generateDigest(Array.from({ length: 20 }, (_, i) => entry(`p/f${i}.ts`, `export const v${i} = ${i};\n`.repeat(20))), opts);
    expect(Math.abs(r.tokenCount - countTokens(r.text))).toBeLessThan(r.tokenCount * 0.02);
  });

  it('reports progress up to the end', async () => {
    const seen: number[] = [];
    await generateDigest([entry('a.ts'), entry('b.ts'), entry('c.ts')], opts, (done) => seen.push(done));
    expect(seen).toEqual([1, 2, 3]);
  });
});

describe('countTokens', () => {
  it('counts special-token strings as plain text', () => expect(countTokens('a <|endoftext|> b')).toBeGreaterThan(4));
  it('copes with one enormous repetitive line', () => expect(countTokens('x'.repeat(400_000))).toBeGreaterThan(0), 10_000);
});
