/// <reference lib="webworker" />
import { generateDigest } from '../digest';
import { inspectFiles } from '../tokenCache';
import type { WorkerRequest, WorkerResponse } from './protocol';

const ctx = self as unknown as DedicatedWorkerGlobalScope;
const post = (msg: WorkerResponse) => ctx.postMessage(msg);

ctx.addEventListener('message', async ({ data: req }: MessageEvent<WorkerRequest>) => {
  try {
    const result = req.type === 'inspect'
      ? await inspectFiles(req.entries)
      : await generateDigest(req.entries, req.options, (done, total) => post({ id: req.id, type: 'progress', done, total }));
    post({ id: req.id, type: 'done', result });
  } catch (err) {
    post({ id: req.id, type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
});
