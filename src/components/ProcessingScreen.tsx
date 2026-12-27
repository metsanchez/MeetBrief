import { useEffect, useRef, useState, useMemo } from "react";
import { MLPlatformClient } from "../services/api";
import { TranscriptionService } from "../services/transcription";
import { NoteGeneratorService } from "../services/noteGenerator";
import { StorageService } from "../services/storage";
import { getDirname } from "../utils/path";
import type {
  AppConfig,
  MeetingNote,
  MeetingType,
  ProcessingState,
  RecordingBookmark,
} from "../types";

function formatStreamPreview(raw: string): string {
  try {
    const trimmed = raw.trim();
    const firstBrace = trimmed.indexOf("{");
    if (firstBrace === -1) return raw;

    let jsonStr = trimmed.substring(firstBrace);
    jsonStr = jsonStr.replace(/,\s*([}\]])/g, "$1");

    let braces = 0;
    let brackets = 0;
    let inStr = false;
    let esc = false;
    for (const ch of jsonStr) {
      if (esc) { esc = false; continue; }
      if (ch === "\\") { esc = true; continue; }
      if (ch === '"') { inStr = !inStr; continue; }
      if (inStr) continue;
      if (ch === "{") braces++;
      if (ch === "}") braces--;
      if (ch === "[") brackets++;
      if (ch === "]") brackets--;
    }
    if (inStr) jsonStr += '"';
    jsonStr = jsonStr.replace(/,\s*$/, "");
    while (brackets > 0) { jsonStr += "]"; brackets--; }
    while (braces > 0) { jsonStr += "}"; braces--; }

    const obj = JSON.parse(jsonStr) as Record<string, unknown>;
    const lines: string[] = [];

    if (obj.meeting_title) lines.push(`📋 ${obj.meeting_title}`);
    if (obj.duration) lines.push(`⏱ Süre: ${obj.duration}`);
    if (Array.isArray(obj.participants) && obj.participants.length > 0)
      lines.push(`👥 ${obj.participants.join(", ")}`);
    if (obj.summary) lines.push(`\n📝 Özet\n${obj.summary}`);
    if (Array.isArray(obj.topics)) {
      for (const t of obj.topics) {
        const topic = t as Record<string, unknown>;
        lines.push(`\n🔹 ${topic.title ?? "Konu"}${topic.timestamp ? ` (${topic.timestamp})` : ""}`);
        if (topic.discussion) lines.push(`   ${topic.discussion}`);
        if (Array.isArray(topic.decisions) && topic.decisions.length > 0)
          lines.push(`   ✅ Kararlar: ${topic.decisions.join("; ")}`);
        if (Array.isArray(topic.action_items)) {
          for (const ai of topic.action_items) {
            const item = ai as Record<string, unknown>;
            lines.push(`   📌 ${item.task ?? ""}${item.assignee ? ` → ${item.assignee}` : ""}`);
          }
        }
      }
    }
    if (Array.isArray(obj.key_decisions) && obj.key_decisions.length > 0) {
      lines.push(`\n✅ Önemli Kararlar`);
      for (const d of obj.key_decisions) lines.push(`  • ${d}`);
    }
    if (Array.isArray(obj.open_questions) && obj.open_questions.length > 0) {
      lines.push(`\n❓ Açık Sorular`);
      for (const q of obj.open_questions) lines.push(`  • ${q}`);
    }
    if (Array.isArray(obj.next_steps) && obj.next_steps.length > 0) {
      lines.push(`\n➡️ Sonraki Adımlar`);
      for (const s of obj.next_steps) lines.push(`  • ${s}`);
    }

    return lines.join("\n");
  } catch {
    return raw;
  }
}

interface Props {
  chunks: string[];
  meetingTitle: string;
  meetingType: MeetingType;
  config: AppConfig;
  bookmarks?: RecordingBookmark[];
  preTranscribed?: Map<string, string>;
  onComplete: (notePath: string) => void;
  onError: (error: string) => void;
  onBack: () => void;
  onViewNote?: (notePath: string) => void;
}

export function ProcessingScreen({
  chunks,
  meetingTitle,
  meetingType,
  config,
  bookmarks,
  preTranscribed,
  onComplete,
  onError,
  onBack,
  onViewNote,
}: Props) {
  const [state, setState] = useState<ProcessingState>({
    currentStep: "transcribing",
    steps: {
      transcribing: "processing",
      generating_notes: "pending",
      saving: "pending",
    },
  });
  const [progress, setProgress] = useState("");
  const [streamPreview, setStreamPreview] = useState("");
  const [retrying, setRetrying] = useState(false);
  const [completedPath, setCompletedPath] = useState<string | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const startedRef = useRef(false);
  const cancelledRef = useRef(false);
  const transcriptRef = useRef<string | null>(null);
  const noteRef = useRef<MeetingNote | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const formattedPreview = useMemo(() => formatStreamPreview(streamPreview), [streamPreview]);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    cancelledRef.current = false;
    processRecording();

    return () => {
      cancelledRef.current = true;
      abortRef.current?.abort();
    };
  }, []);

  async function processRecording(retryFromStep?: string) {
    const controller = new AbortController();
    abortRef.current = controller;
    const chatClient = MLPlatformClient.fromAppConfig(config);
    const txClient = MLPlatformClient.forTranscriptionFromAppConfig(config);

    try {
      let transcript = transcriptRef.current;

      if (!transcript || retryFromStep === "transcribing") {
        setState((s) => ({
          ...s,
          currentStep: "transcribing",
          steps: { transcribing: "processing", generating_notes: "pending", saving: "pending" },
          errorMessage: undefined,
        }));
        setProgress(`0/${chunks.length} chunk işleniyor...`);

        const transcriptionService = new TranscriptionService(txClient);
        const preCount = preTranscribed?.size ?? 0;
        if (preCount > 0) {
          setProgress(`${preCount} chunk zaten hazır, kalanlar işleniyor...`);
        }
        transcript = await transcriptionService.transcribeChunks(
          chunks,
          (done, total) => setProgress(`${done}/${total} chunk işlendi`),
          preTranscribed,
          controller.signal
        );
        if (cancelledRef.current || controller.signal.aborted) return;
        transcriptRef.current = transcript;
      }

      if (retryFromStep !== "saving") {
        setState((s) => ({
          ...s,
          currentStep: "generating_notes",
          steps: {
            ...s.steps,
            transcribing: "completed",
            generating_notes: "processing",
            saving: "pending",
          },
          errorMessage: undefined,
        }));
        setProgress("Yapay zekâ notları oluşturuyor...");
        setStreamPreview("");

        const noteService = new NoteGeneratorService(chatClient);
        const note = await noteService.generateNotes(
          transcript,
          meetingType,
          (partial) => {
            if (cancelledRef.current || controller.signal.aborted) return;
            setStreamPreview(partial);
            if (previewRef.current) {
              previewRef.current.scrollTop = previewRef.current.scrollHeight;
            }
          },
          controller.signal,
          {
            outputLanguage: config.outputLanguage,
            customTemplates: config.customTemplates,
            bookmarks,
          }
        );
        if (cancelledRef.current || controller.signal.aborted) return;

        note.date = new Date().toISOString().slice(0, 10);
        if (meetingTitle) {
          note.meeting_title = meetingTitle;
        }

        noteRef.current = note;
      }

      if (cancelledRef.current || controller.signal.aborted) return;

      setState((s) => ({
        ...s,
        currentStep: "saving",
        steps: {
          ...s.steps,
          generating_notes: "completed",
          saving: "processing",
        },
        errorMessage: undefined,
      }));
      setProgress("Not kaydediliyor...");

      const note = noteRef.current!;
      const filePath = await StorageService.saveNote(
        config.notesDir,
        note,
        meetingType,
        undefined,
        {
          customTemplates: config.customTemplates,
          bookmarks,
        }
      );

      try {
        const { writeTextFile } = await import("@tauri-apps/plugin-fs");
        const transcriptPath = filePath.replace(/\.md$/, ".transcript.txt");
        await writeTextFile(transcriptPath, transcript);
      } catch { /* transcript save is non-critical */ }

      if (config.obsidianVaultPath) {
        await StorageService.copyToObsidian(filePath, config.obsidianVaultPath);
      }

      const maxRetries = 3;
      const failedFiles: string[] = [];
      try {
        const { remove, exists } = await import("@tauri-apps/plugin-fs");
        for (const chunkPath of chunks) {
          let deleted = false;
          for (let attempt = 0; attempt < maxRetries; attempt++) {
            try {
              await remove(chunkPath);
              deleted = true;
              break;
            } catch (e) {
              console.warn(`[Cleanup] Attempt ${attempt + 1}/${maxRetries} failed for ${chunkPath}:`, e);
              if (attempt < maxRetries - 1) {
                await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
              }
            }
          }
          if (!deleted) failedFiles.push(chunkPath);
        }

        const dir = chunks[0] ? getDirname(chunks[0]) : "";
        if (dir) {
          try {
            const dirExists = await exists(dir);
            if (dirExists) await remove(dir);
          } catch (e) {
            console.warn(`[Cleanup] Recording directory could not be removed (${dir}):`, e);
          }
        }

        if (failedFiles.length > 0) {
          console.error(`[Cleanup] ${failedFiles.length} dosya silinemedi:`, failedFiles);
        }
      } catch (e) {
        console.error("[Cleanup] Ses dosyası temizleme başarısız:", e);
      }

      if (cancelledRef.current || controller.signal.aborted) return;

      setState((s) => ({
        ...s,
        steps: { ...s.steps, saving: "completed" },
      }));
      setCompletedPath(filePath);

      onComplete(filePath);
    } catch (error) {
      if (cancelledRef.current || controller.signal.aborted) return;
      const errorMsg = error instanceof Error ? error.message : String(error);
      setState((s) => ({
        ...s,
        steps: { ...s.steps, [s.currentStep]: "error" },
        errorMessage: errorMsg,
      }));
      onError(errorMsg);
    } finally {
      setRetrying(false);
    }
  }

  function handleRetry() {
    cancelledRef.current = false;
    setRetrying(true);
    processRecording(state.currentStep);
  }

  function handleCancelProcessing() {
    cancelledRef.current = true;
    if (abortRef.current) abortRef.current.abort();
    onBack();
  }

  const stepLabels: Record<string, string> = {
    transcribing: "Transkripsiyon",
    generating_notes: "Not Üretimi",
    saving: "Kayıt",
  };

  function renderStepIcon(status: string) {
    switch (status) {
      case "processing":
        return <div className="spinner" />;
      case "completed":
        return <span>&#10003;</span>;
      case "error":
        return <span>&#10005;</span>;
      default:
        return null;
    }
  }

  const stepKeys = Object.keys(state.steps) as Array<keyof typeof state.steps>;

  return (
    <div className="screen processing-screen" role="status" aria-live="polite">
      <h1>İşleniyor...</h1>

      <div className="timeline" aria-label="İşlem adımları">
        {stepKeys.map((step, i) => {
          const status = state.steps[step];
          return (
            <div key={step} className={`timeline-step step-${status}`}>
              <div className="timeline-marker">
                <div className="timeline-dot" aria-hidden="true">
                  {renderStepIcon(status)}
                </div>
                {i < stepKeys.length - 1 && (
                  <div className="timeline-line" aria-hidden="true" />
                )}
              </div>
              <div className="timeline-content">
                <span className="timeline-label">{stepLabels[step]}</span>
              </div>
            </div>
          );
        })}
      </div>

      <p className="progress-text">{progress}</p>

      {!completedPath && !state.errorMessage && (
        <button
          onClick={handleCancelProcessing}
          className="btn-cancel-processing"
          aria-label="İşlemi iptal et"
        >
          ✕ İptal Et
        </button>
      )}

      {streamPreview && state.currentStep === "generating_notes" && (
        <div className="stream-preview" ref={previewRef}>
          <div className="stream-preview-header">
            <span className="stream-preview-dot" />
            Canlı Önizleme
          </div>
          <pre className="stream-preview-content">{formattedPreview}</pre>
        </div>
      )}

      {completedPath && !state.errorMessage && (
        <div className="processing-complete-actions">
          <p className="progress-text" style={{ color: "var(--accent-success)", fontWeight: 500 }}>
            ✓ Notlar hazır!
          </p>
          {onViewNote && (
            <button
              onClick={() => onViewNote(completedPath)}
              className="btn-action btn-action-primary"
            >
              Notu Görüntüle
            </button>
          )}
        </div>
      )}

      {state.errorMessage && (
        <div className="error-message" role="alert">
          <p>Hata: {state.errorMessage}</p>
          <div className="error-actions">
            <button
              onClick={handleRetry}
              disabled={retrying}
              className="btn-action btn-action-primary"
              aria-label="Başarısız adımdan yeniden dene"
            >
              {retrying ? "Deneniyor..." : "↻ Yeniden Dene"}
            </button>
            <button
              onClick={onBack}
              className="btn-action"
              aria-label="Kayıt ekranına geri dön"
            >
              ← Geri Dön
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
