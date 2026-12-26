/**
 * Dedicated Web Worker for OPFS createSyncAccessHandle() Streaming Tensor Writes
 * Runs fetch -> inflate -> pixelUnpack -> bmPack -> FileSystemSyncAccessHandle off main thread.
 */

import { checkOpfsAdmission, streamCompressedPixelsToOpfs } from './opfsStreamingLoader';

self.onmessage = async (ev: MessageEvent) => {
  const msg = ev.data || {};
  if (msg.type === 'STREAM_URL_TO_OPFS') {
    try {
      const admission = await checkOpfsAdmission(msg.params);
      if (!admission.admitted) {
        self.postMessage({ type: 'REFUSED', id: msg.id, admission });
        return;
      }

      const resp = await fetch(msg.url);
      if (!resp.ok || !resp.body) {
        throw new Error(`HTTP ${resp.status} fetching ${msg.url}`);
      }

      const result = await streamCompressedPixelsToOpfs({
        sourceStream: resp.body,
        fileName: msg.fileName || 'model_weights.bm3',
        params: msg.params,
        rows: msg.rows,
        cols: msg.cols,
        rawBitCount: msg.rawBitCount,
        exactPayloadBytes: msg.exactPayloadBytes,
        onProgress: (progress) => self.postMessage({ type: 'PROGRESS', id: msg.id, progress }),
      });

      result.handle?.close();
      self.postMessage({
        type: 'COMPLETE',
        id: msg.id,
        admitted: result.admitted,
        opfsMode: result.opfsMode,
        opfsBytesWritten: result.opfsBytesWritten,
        inflatedBytes: result.inflatedBytes,
      });
    } catch (err: any) {
      self.postMessage({
        type: 'ERROR',
        id: msg.id,
        error: err?.message || String(err),
      });
    }
  }
};
