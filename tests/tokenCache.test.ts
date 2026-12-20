import { it, expect } from 'vitest';
import { inspectFiles } from '../lib/tokenCache';
import { entry } from './helpers';

it('gives every file an answer, so nothing is retried forever', async () => {
  const broken = entry('broken.ts');
  broken.file!.arrayBuffer = () => Promise.reject(new Error('gone'));
  const infos = await inspectFiles([entry('a.ts', 'hello world'), entry('logo.png'), entry('blob', new Uint8Array([0])), broken]);
  expect(infos.get('a.ts')).toEqual({ status: 'text', tokens: 2 });
  expect([...infos.values()].map((i) => i.status)).toEqual(['text', 'binary', 'binary', 'unreadable']);
});
