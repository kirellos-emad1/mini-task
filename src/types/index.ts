export type Manifest =  {
  docId: string;
  url: string;
  downloadedAt: string;
  status: number;
  contentType: string;
  size: number;
  sha256: string;
  title: string;
}

export type Chunk = {
  id: string;
  start: number;
  end: number;
  text?: string;
}

export type ChunksFile = {
  chunks: Chunk[];
  size?: number;
}

export type EventInfo  = {
  kind: string | null;
  asOf: string | null;
  summary: string | null;
  startIdx: number;
  endIdx: number;
}

export type ExtractObject = {
  doc: {
    company: string;
    ticker: string;
    filingType: string | null;
  };
  event: {
    kind: string;
    asOf: string | null;
    summary: string | null;
  };
  evidence: Array<{
    field: string;
    snippet: string;
    chunkId?: string;
    start?: number;
    end?: number;
  }>;
}