import { useEffect, useRef, useState, useMemo } from "react";
import {
  Check,
  X,
  Loader2,
  RotateCcw,
  ArrowLeft,
  FileText,
} from "lucide-react";
import { MLPlatformClient } from "../services/api";
import { TranscriptionService } from "../services/transcription";
import { NoteGeneratorService } from "../services/noteGenerator";
import { StorageService } from "../services/storage";
import { getDirname, isPathInsideDir } from "../utils/path";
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

    if (obj.meeting_title) lines.push(`${obj.meeting_title}`);
    if (obj.duration) lines.push(`Süre: ${obj.duration}`);
    if (Array.isArray(obj.participants) && obj.participants.length > 0)
      lines.push(`Katılımcılar: ${obj.participants.join(", ")}`);
    if (obj.summary) lines.push(`\nÖzet\n${obj.summary}`);
    if (Array.isArray(obj.topics)) {
      for (const t of obj.topics) {
        const topic = t as Record<string, unknown>;
        lines.push(
          `\n— ${topic.title ?? "Konu"}${topic.timestamp ? ` (${topic.timestamp})` : ""}`
        );
        if (topic.discussion) lines.push(`  ${topic.discussion}`);
        if (Array.isArray(topic.decisions) && topic.decisions.length > 0)
          lines.push(`  Kararlar: ${topic.decisions.join("; ")}`);
        if (Array.isArray(topic.action_items)) {
          for (const ai of topic.action_items) {
            const item = ai as Record<string, unknown>;
            lines.push(
              `  • ${item.task ?? ""}${item.assignee ? ` → ${item.assignee}` : ""}`
            );
          }
        }
      }
    }
    if (Array.isArray(obj.key_decisions) && obj.key_decisions.length > 0) {
      lines.push(`\nÖnemli Kararlar`);
      for (const d of obj.key_decisions) lines.push(`  • ${d}`);
    }
    if (Array.isArray(obj.open_questions) && obj.open_questions.length > 0) {
      lines.push(`\nAçık Sorular`);
      for (const q of obj.open_questions) lines.push(`  • ${q}`);
    }
    if (Array.isArray(obj.next_steps) && obj.next_steps.length > 0) {
      lines.push(`\nSonraki Adımlar`);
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
  cleanupSourceAudio?: boolean;
  onComplete: (notePath: string) => void;
  onError: (error: string) => void;
  onBack: () => void;
  onViewNote?: (notePath: string) => void;
}

const STEP_META: Record<
  keyof ProcessingState["steps"],
  { label: string; hint: string }
> = {
  transcribing: {
    label: "Transkripsiyon",
    hint: "Ses kayıtları metne dönüştürülüyor",
  },
  generating_notes: {
    label: "Not Üretimi",
    hint: "Yapay zeka özet ve aksiyonları çıkarıyor",
  },
  saving: {
    label: "Kayıt",
    hint: "Markdown not kaydediliyor ve geçici ses dosyaları temizleniyor",
  },
};

export function ProcessingScreen({
  chunks,
  meetingTitle,
  meetingType,
  config,
  bookmarks,
  preTranscribed,
  cleanupSourceAudio = true,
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
  const [cleanedAudio, setCleanedAudio] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);
  const startedRef = useRef(false);
  const cancelledRef = useRef(false);
  const transcriptRef = useRef<string | null>(null);
  const noteRef = useRef<MeetingNote | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const formattedPreview = useMemo(
    () => formatStreamPreview(streamPreview),
    [streamPreview]
  );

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
          steps: {
            transcribing: "processing",
            generating_notes: "pending",
            saving: "pending",
          },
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
        setProgress("Yapay zeka notları oluşturuyor...");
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

      let deletedAnyChunk = false;
      if (cleanupSourceAudio && config.recordingsDir) {
        const maxRetries = 3;
        const failedFiles: string[] = [];
        const sessionDirs = new Set<string>();
        try {
          const { remove, exists } = await import("@tauri-apps/plugin-fs");
          for (const chunkPath of chunks) {
            if (!isPathInsideDir(chunkPath, config.recordingsDir)) {
              continue;
            }
            let deleted = false;
            for (let attempt = 0; attempt < maxRetries; attempt++) {
              try {
                await remove(chunkPath);
                deleted = true;
                deletedAnyChunk = true;
                const parentDir = getDirname(chunkPath);
                if (parentDir && isPathInsideDir(parentDir, config.recordingsDir)) {
                  sessionDirs.add(parentDir);
                }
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

          for (const dir of sessionDirs) {
            try {
              const dirExists = await exists(dir);
              if (!dirExists) continue;
              try {
                await remove(dir);
              } catch {
                await remove(dir, { recursive: true });
              }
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
      }

      if (cancelledRef.current || controller.signal.aborted) return;

      setCleanedAudio(deletedAnyChunk);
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

  function renderStepIcon(status: string) {
    switch (status) {
      case "processing":
        return (
          <Loader2
            size={15}
            strokeWidth={2}
            className="timeline-spinner"
            aria-hidden={true}
          />
        );
      case "completed":
        return <Check size={15} strokeWidth={2.25} aria-hidden={true} />;
      case "error":
        return <X size={15} strokeWidth={2.25} aria-hidden={true} />;
      default:
        return null;
    }
  }

  const stepKeys = Object.keys(state.steps) as Array<keyof typeof state.steps>;

  return (
    <div className="screen processing-screen" role="status" aria-live="polite">
      <header className="capture-header">
        <h1>{completedPath ? "Notlar Hazır" : "İşleniyor"}</h1>
        {meetingTitle.trim() && (
          <p className="capture-subtitle">{meetingTitle.trim()}</p>
        )}
      </header>

      <div className="processing-card">
        <div className="timeline" aria-label="İşlem adımları">
          {stepKeys.map((step, i) => {
            const status = state.steps[step];
            const meta = STEP_META[step];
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
                  <span className="timeline-label">{meta.label}</span>
                  {status === "processing" && (
                    <span className="timeline-sublabel">{meta.hint}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {progress && !completedPath && <p className="progress-text">{progress}</p>}

        {!completedPath && !state.errorMessage && (
          <button
            type="button"
            onClick={handleCancelProcessing}
            className="btn-cancel-processing"
            aria-label="İşlemi iptal et"
          >
            <X size={14} strokeWidth={1.75} aria-hidden={true} />
            <span>İptal Et</span>
          </button>
        )}

        {completedPath && !state.errorMessage && (
          <div className="processing-complete-actions">
            <span className="processing-complete-badge">
              <Check size={15} strokeWidth={2} aria-hidden={true} />
              <span>
                {cleanedAudio
                  ? "Notlar hazır · Geçici ses dosyaları cihazdan silindi"
                  : "Notlar hazır!"}
              </span>
            </span>
            {onViewNote && (
              <button
                type="button"
                onClick={() => onViewNote(completedPath)}
                className="capture-btn-action capture-btn-action-primary"
              >
                <FileText size={14} strokeWidth={1.75} aria-hidden={true} />
                <span>Notu Görüntüle</span>
              </button>
            )}
          </div>
        )}
      </div>

      {streamPreview && state.currentStep === "generating_notes" && (
        <div className="stream-preview" ref={previewRef}>
          <div className="stream-preview-header">
            <span className="stream-preview-dot" aria-hidden="true" />
            <span>Canlı Önizleme</span>
          </div>
          <pre className="stream-preview-content">{formattedPreview}</pre>
        </div>
      )}

      {state.errorMessage && (
        <div className="capture-alert" role="alert">
          <div className="capture-alert-content">
            <X
              size={16}
              strokeWidth={2}
              className="capture-alert-icon"
              aria-hidden={true}
            />
            <p>Hata: {state.errorMessage}</p>
          </div>
          <div className="capture-alert-actions">
            <button
              type="button"
              onClick={handleRetry}
              disabled={retrying}
              className="capture-btn-action capture-btn-action-primary"
              aria-label="Başarısız adımdan yeniden dene"
            >
              <RotateCcw size={14} strokeWidth={1.75} aria-hidden={true} />
              <span>{retrying ? "Deneniyor..." : "Yeniden Dene"}</span>
            </button>
            <button
              type="button"
              onClick={onBack}
              className="capture-btn-action"
              aria-label="Kayıt ekranına geri dön"
            >
              <ArrowLeft size={14} strokeWidth={1.75} aria-hidden={true} />
              <span>Geri Dön</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
