'use client';

import { useIngest } from '@/hooks/useIngest';
import Landing from './Landing';
import Workspace from './Workspace';

export default function IngestTool() {
  const ingest = useIngest();
  const { loaded, error } = ingest;

  return (
    <>
      {error && (
        <div role="alert" className="fixed inset-x-4 top-4 z-20 mx-auto flex max-w-xl items-start justify-between gap-4 border-2 border-ink bg-white p-4 shadow-[8px_8px_0_#D2361C]">
          <p>{error}</p>
          <button onClick={() => ingest.setError(null)} className="font-semibold underline underline-offset-4">Dismiss</button>
        </div>
      )}
      {loaded ? <Workspace ingest={ingest} source={loaded.source} tree={loaded.tree} /> : <Landing ingest={ingest} />}
    </>
  );
}