import { readFile } from "@tauri-apps/plugin-fs";
import { MLPlatformClient } from "./api";
import { getBasename } from "../utils/path";

interface ChunkInfo {
  path: string;
  source: "sys" | "mic" | "chunk";
  index: number;
  filename?: string;
}

const STANDARD_CHUNK_RE = /^(sys|mic|chunk)-(\d+)\.wav$/;
const SUPPORTED_AUDIO_EXT_RE = /\.(wav|mp3|m4a|ogg|webm|flac)$/i;

const PARALLEL_LIMIT = 5;

export class TranscriptionService {
  private client: MLPlatformClient;

  constructor(client: MLPlatformClient) {
    this.client = client;
  }

  async transcribeChunks(
    chunkPaths: string[],
    onProgress?: (completed: number, total: number) => void,
    preTranscribed?: Map<string, string>,
    signal?: AbortSignal
  ): Promise<string> {
    const chunks = this.parseChunkPaths(chunkPaths);
    if (chunks.length === 0) {
      return "";
    }

    const total = chunks.length;
    let completed = 0;

    const transcriptions = new Map<string, string>();

    const preMap = new Map<string, string>();
    if (preTranscribed) {
      for (const [path, text] of preTranscribed) {
        preMap.set(path, text);
      }
    }

    const remaining = chunks.filter((c) => !preMap.has(c.path));
    const skipped = chunks.filter((c) => preMap.has(c.path));

    for (const c of skipped) {
      transcriptions.set(`${c.source}-${c.index}`, preMap.get(c.path)!);
      completed++;
      onProgress?.(completed, total);
    }

    for (let i = 0; i < remaining.length; i += PARALLEL_LIMIT) {
      if (signal?.aborted) {
        const err = new Error("İşlem iptal edildi");
        err.name = "AbortError";
        throw err;
      }

      const batch = remaining.slice(i, i + PARALLEL_LIMIT);
      const results = await Promise.all(
        batch.map(async (chunk) => {
          const audioBytes = await this.readFileAsBytes(chunk.path);
          const sizeMB = (audioBytes.byteLength / (1024 * 1024)).toFixed(1);
          console.log(`[Transcription] ${chunk.path} — ${sizeMB}MB`);
          if (audioBytes.byteLength > 24 * 1024 * 1024) {
            throw new Error(
              `Ses dosyası çok büyük (${sizeMB}MB). API limiti 25MB. Daha kısa chunk süresi deneyin.`
            );
          }
          const text = chunk.filename
            ? await this.client.transcribeAudio(
                audioBytes,
                undefined,
                undefined,
                signal,
                chunk.filename
              )
            : signal
              ? await this.client.transcribeAudio(audioBytes, undefined, undefined, signal)
              : await this.client.transcribeAudio(audioBytes);
          return { key: `${chunk.source}-${chunk.index}`, text };
        })
      );

      for (const r of results) {
        transcriptions.set(r.key, r.text);
        completed++;
        onProgress?.(completed, total);
      }
    }

    return this.assembleTranscript(chunks, transcriptions);
  }

  private parseChunkPaths(paths: string[]): ChunkInfo[] {
    const standard: ChunkInfo[] = [];
    const standalone: { path: string; filename: string }[] = [];

    for (const p of paths) {
      const filename = getBasename(p);
      const match = filename.match(STANDARD_CHUNK_RE);
      if (match) {
        standard.push({
          path: p,
          source: match[1] as ChunkInfo["source"],
          index: parseInt(match[2], 10),
        });
      } else if (SUPPORTED_AUDIO_EXT_RE.test(filename)) {
        standalone.push({ path: p, filename });
      }
    }

    let nextIndex =
      standard.length > 0
        ? Math.max(
            -1,
            ...standard.filter((c) => c.source === "chunk").map((c) => c.index)
          ) + 1
        : 0;

    const imported: ChunkInfo[] = standalone.map((item) => ({
      path: item.path,
      source: "chunk",
      index: nextIndex++,
      filename: item.filename,
    }));

    return [...standard, ...imported].sort(
      (a, b) => a.index - b.index || a.source.localeCompare(b.source)
    );
  }

  private assembleTranscript(
    chunks: ChunkInfo[],
    transcriptions: Map<string, string>
  ): string {
    if (chunks.length === 0) {
      return "";
    }

    const isDualStream = chunks.some((c) => c.source === "sys");

    if (!isDualStream) {
      return chunks
        .map((c) => transcriptions.get(`${c.source}-${c.index}`) ?? "")
        .filter((t) => t.length > 0)
        .join("\n\n");
    }

    const maxIndex = Math.max(...chunks.map((c) => c.index));
    const sections: string[] = [];

    for (let i = 0; i <= maxIndex; i++) {
      const sysText = transcriptions.get(`sys-${i}`) ?? "";
      const micText = transcriptions.get(`mic-${i}`) ?? "";

      if (sysText || micText) {
        const header = `--- Bölüm ${i + 1} ---`;
        const parts = [header];
        if (sysText) parts.push(`[Karşı taraf]\n${sysText}`);
        if (micText) parts.push(`[Ben]\n${micText}`);
        sections.push(parts.join("\n\n"));
      }
    }

    return sections.join("\n\n");
  }

  private async readFileAsBytes(filePath: string): Promise<Uint8Array> {
    const bytes = await readFile(filePath);
    return new Uint8Array(bytes);
  }
}
