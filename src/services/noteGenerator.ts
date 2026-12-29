import { MLPlatformClient, type ChatMessage } from "./api";
import type {
  ActionItem,
  CustomTemplate,
  MeetingNote,
  MeetingType,
  OutputLanguage,
  RecordingBookmark,
  Topic,
} from "../types";

export interface GenerateNotesOptions {
  outputLanguage?: OutputLanguage;
  customTemplates?: CustomTemplate[];
  bookmarks?: RecordingBookmark[];
}

const BOOKMARK_KIND_LABELS_TR: Record<string, string> = {
  highlight: "Önemli An",
  decision: "Karar",
  action: "Aksiyon",
  question: "Soru",
  note: "Not",
};

const BOOKMARK_KIND_LABELS_EN: Record<string, string> = {
  highlight: "Highlight",
  decision: "Decision",
  action: "Action",
  question: "Question",
  note: "Note",
};

const BASE_PROMPT_TR = `Sen MeetBrief için uzman bir toplantı notu asistanısın. Sana verilen toplantı transkriptini analiz edip yalnızca transkriptteki gerçeklere dayanan, yüksek kaliteli ve yapılandırılmış JSON notları üreteceksin.

Konuşmacı kaynakları:
- [Ben] veya [Self]: Kullanıcının kendi sesi (mikrofon kaydı)
- [Karşı taraf] veya [Other]: Diğer katılımcıların sesi (sistem sesi / loopback kaydı)

Bu iki akış aynı zaman dilimini temsil eder. Akustik yankı, örtüşen cümleler veya tekrarları mutlaka tekilleştir; konuşmaları kronolojik ve tutarlı bir akışa oturt. Kimin neye söz verdiğini konuşmacı etiketlerine göre doğru eşleştir.

Çıktını SADECE aşağıdaki geçerli JSON şemasında döndür, öncesinde veya sonrasında açıklama ya da markdown ekleme:

{
  "meeting_title": "Kısa ve net toplantı başlığı",
  "duration": "Transkriptte geçiyorsa veya tahmin edilebiliyorsa süre, yoksa Belirtilmedi",
  "participants": ["Yalnızca transkriptte geçen veya açıkça anlaşılan katılımcılar"],
  "summary": "Toplantının amacını, ana sonucunu ve kritik sonraki adımı özetleyen 2-4 cümlelik yönetici özeti",
  "topics": [
    {
      "title": "Net konu başlığı",
      "timestamp": "MM:SS formatında yaklaşık zaman (bilinmiyorsa boş string)",
      "discussion": "Bu konuda tartışılan temel argümanlar, veriler ve bağlam",
      "decisions": ["Bu konu özelinde kesinleşen kararlar (gerekçesiyle birlikte)"],
      "action_items": [
        { "task": "Somut ve eyleme dönük görev", "assignee": "Sorumlu kişi (belirtilmediyse Belirtilmedi)", "deadline": "Vade / tarih (belirtilmediyse Belirtilmedi)" }
      ]
    }
  ],
  "key_decisions": ["Toplantı genelindeki en önemli kararlar (kısa bağlamıyla)"],
  "open_questions": ["Cevaplanmamış, ertelenen veya risk oluşturan açık sorular"],
  "next_steps": ["Öncelik sırasına göre net sonraki adımlar"]
}

Kesin kurallar:
- Doğal, akıcı ve profesyonel Türkçe yaz (şapkalı a/i/u kullanma).
- HALÜSİNASYON YASAK: Yalnızca transkriptte ve kullanıcı yer imlerinde geçen isimleri, sayıları, tarihleri, kararları ve görevleri yaz. Transkriptte olmayan hiçbir bilgiyi uydurma.
- Belirsiz sorumlu veya teslim tarihlerini "Belirtilmedi" olarak yaz; karar ya da açık soru yoksa ilgili diziyi boş bırak ([]).
- Özet sıkı ve bilgi yoğun olsun; uzun toplantılarda bile 3-7 anlamlı konu başlığını geçme.
- Aksiyon maddeleri fiille başlayan, doğrudan uygulanabilir somut görevler olsun.
- Örtüşen [Ben]/[Karşı taraf] tekrarlarını birleştir ve doğru kişiye atfet.`;

const BASE_PROMPT_EN = `You are an expert meeting notes assistant for MeetBrief. Analyze the provided meeting transcript and produce crisp, high-signal, strictly grounded structured notes in JSON.

Speaker streams:
- [Self], [You], or [Ben]: The local user's voice (microphone capture)
- [Other] or [Karşı taraf]: Remote participants' audio (system loopback capture)

Both streams cover the same timeline. Deduplicate acoustic bleed, echo, or overlapping utterances across loopback and microphone tracks, reconstruct a clean chronological flow, and attribute commitments accurately to the speaker who made them.

Return ONLY valid JSON matching the exact schema below—no preamble, commentary, or extra prose:

{
  "meeting_title": "Concise, descriptive meeting title",
  "duration": "Duration if stated or inferable, otherwise Not specified",
  "participants": ["Only participants explicitly named or clearly present in the transcript"],
  "summary": "Crisp 2-4 sentence executive summary covering purpose, primary outcome, and key next milestone",
  "topics": [
    {
      "title": "Focused topic heading",
      "timestamp": "Approximate MM:SS timestamp if inferable, otherwise empty string",
      "discussion": "Concise synthesis of key points, tradeoffs, numbers, and context discussed",
      "decisions": ["Concrete decisions reached on this topic with brief rationale"],
      "action_items": [
        { "task": "Specific, actionable task starting with a verb", "assignee": "Owner name or Not specified", "deadline": "Due date/timeframe or Not specified" }
      ]
    }
  ],
  "key_decisions": ["Top-level decisions across the meeting with concise context"],
  "open_questions": ["Unresolved questions, blockers, or deferred items requiring follow-up"],
  "next_steps": ["Concrete ordered next steps and ownership"]
}

Strict rules:
- Write in clear, natural, professional English.
- ZERO HALLUCINATIONS: Ground every fact, name, number, date, decision, and task strictly in the transcript and user bookmarks. Never invent details that were not spoken.
- Use "Not specified" for missing assignee, deadline, or duration; return an empty array [] when a section has no real items.
- Keep the executive summary tight and limit topics to 3-7 well-scoped themes even in long meetings.
- Make action items concrete and immediately trackable.
- Deduplicate overlapping [Self]/[Other] lines and preserve accurate speaker attribution.`;

const TEMPLATE_ADDITIONS_TR: Record<string, string> = {
  general: "",
  standup: `

Ek kurallar (Standup):
- Her katılımcıyı ayrı bir konu başlığı altında ele al: "Dün tamamlananlar", "Bugün planlananlar" ve "Engeller".
- Kısa, taranabilir ve blokaj odaklı tut.`,
  retrospective: `

Ek kurallar (Retrospektif):
- Konuları "İyi gidenler", "Geliştirilecek alanlar" ve "İyileştirme aksiyonları" altında grupla.
- Tekrarlayan kök nedenleri ve ekip motivasyonunu özetle.
- Somut iyileştirme adımlarını sorumlu kişiyle action_items içine yaz.`,
  "one-on-one": `

Ek kurallar (1:1):
- Kariyer gelişimi, geri bildirim, engeller, öncelikler ve karşılıklı beklentilere odaklan.
- Hassas kişisel konuları özenli ve profesyonel bir dille özetle.
- Bir sonraki 1:1 için takip başlıklarını next_steps içine ekle.`,
  planning: `

Ek kurallar (Planlama):
- Sprint/proje hedeflerini, kapsam kararlarını ve öncelikleri açıkça listele.
- Konuşulduysa efor / story point tahminlerini, bağımlılıkları ve riskleri kaydet.
- Her görev için mümkünse sorumlu kişi ve hedef vade bilgisini çıkar.`,
};

const TEMPLATE_ADDITIONS_EN: Record<string, string> = {
  general: "",
  standup: `

Template focus (Standup):
- Group topics by participant covering "Yesterday", "Today", and "Blockers".
- Keep updates ultra-concise and highlight blockers in open_questions.`,
  retrospective: `

Template focus (Retrospective):
- Organize topics into "What went well", "What to improve", and "Actionable experiments".
- Capture recurring root causes and team sentiment concisely.
- Turn concrete process improvements into owned action_items.`,
  "one-on-one": `

Template focus (1:1):
- Focus on growth, feedback, blockers, priorities, and mutual commitments.
- Summarize sensitive topics thoughtfully and concisely.
- Capture follow-ups for the next 1:1 under next_steps.`,
  planning: `

Template focus (Planning):
- List sprint/project goals, scope tradeoffs, and explicit priorities.
- Record story points, effort estimates, dependencies, and delivery risks whenever mentioned.
- Capture owner and target deadline on every planned task.`,
};

function stripThinkingBlocks(raw: string): string {
  return raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}

function normalizeSmartQuotes(text: string): string {
  return text
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'");
}

function escapeControlCharsInsideStrings(json: string): string {
  let out = "";
  let inString = false;
  let escape = false;

  for (let i = 0; i < json.length; i++) {
    const ch = json[i];
    if (escape) {
      out += ch;
      escape = false;
      continue;
    }
    if (ch === "\\" && inString) {
      out += ch;
      escape = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      out += ch;
      continue;
    }
    if (inString) {
      const code = ch.charCodeAt(0);
      if (ch === "\n") {
        out += "\\n";
        continue;
      }
      if (ch === "\r") {
        out += "\\r";
        continue;
      }
      if (ch === "\t") {
        out += "\\t";
        continue;
      }
      if (code < 0x20) {
        out += `\\u${code.toString(16).padStart(4, "0")}`;
        continue;
      }
    }
    out += ch;
  }

  return out;
}

function detectEnglishLike(text: string): boolean {
  const hasTurkishChars = /[ğüşıöçĞÜŞİÖÇ]/.test(text);
  if (hasTurkishChars) return false;
  const englishHits =
    text.match(
      /\b(the|and|with|for|that|from|summary|decisions|action items|next steps|open questions|topics)\b/gi
    )?.length ?? 0;
  return englishHits >= 2;
}

export class NoteGeneratorService {
  private client: MLPlatformClient;

  constructor(client: MLPlatformClient) {
    this.client = client;
  }

  async generateNotes(
    transcript: string,
    meetingType: MeetingType = "general",
    onStream?: (partialContent: string) => void,
    signal?: AbortSignal,
    options?: GenerateNotesOptions
  ): Promise<MeetingNote> {
    const outLang: OutputLanguage = options?.outputLanguage ?? "tr";
    const useEnglishPrompt = outLang === "en";

    const basePrompt = useEnglishPrompt ? BASE_PROMPT_EN : BASE_PROMPT_TR;
    const templateMap = useEnglishPrompt
      ? TEMPLATE_ADDITIONS_EN
      : TEMPLATE_ADDITIONS_TR;
    const builtinAddition = templateMap[meetingType] ?? "";
    const customTemplate = options?.customTemplates?.find(
      (t) => t.id === meetingType
    );
    const customAddition = customTemplate
      ? useEnglishPrompt
        ? `\n\nCustom template rules (${customTemplate.name}):\n${customTemplate.promptInstructions}`
        : `\n\nEk kurallar (${customTemplate.name}):\n${customTemplate.promptInstructions}`
      : "";

    let languageRule = "";
    if (outLang === "en") {
      languageRule =
        "\n\nLanguage rule: Write every single field (title, summary, topics, decisions, action items, open questions, next steps) in crisp, natural English.";
    } else if (outLang === "auto") {
      languageRule =
        "\n\nDil kuralı / Language rule: Detect the dominant language of the transcript and write ALL output fields in that exact language (e.g. English for English transcripts, natural Turkish for Turkish transcripts).";
    }

    const systemPrompt =
      basePrompt + builtinAddition + customAddition + languageRule;

    const bookmarkLabels = useEnglishPrompt
      ? BOOKMARK_KIND_LABELS_EN
      : BOOKMARK_KIND_LABELS_TR;

    let userContent = useEnglishPrompt
      ? `Analyze the following meeting transcript and produce strictly grounded structured notes:\n\n${transcript}`
      : `Aşağıdaki toplantı transkriptini analiz et ve yalnızca transkripte dayanan yapılandırılmış notlar üret:\n\n${transcript}`;

    if (options?.bookmarks && options.bookmarks.length > 0) {
      const bmLines = options.bookmarks.map((b) => {
        const label =
          bookmarkLabels[b.kind] ?? (useEnglishPrompt ? "Note" : "Not");
        const fallbackText = useEnglishPrompt
          ? "Marked as key moment"
          : "Önemli an olarak işaretlendi";
        return `- [${b.formattedTime}] (${label}): ${b.text || fallbackText}`;
      });
      userContent += useEnglishPrompt
        ? `\n\n[User Live Bookmarks & Notes]\nThe user explicitly flagged these moments during the meeting. Prioritize them in the summary, decisions, action items, and open questions:\n${bmLines.join("\n")}`
        : `\n\n[Kullanıcı Yer İmleri ve Canlı Notlar]\nKullanıcı toplantı sırasında şu anları özel olarak işaretledi. Bu noktaları özet, kararlar, aksiyon maddeleri ve açık sorularda mutlaka dikkate al:\n${bmLines.join("\n")}`;
    }

    const messages: ChatMessage[] = [
      { role: "system", content: systemPrompt },
      { role: "user", content: userContent },
    ];

    const response = signal
      ? await this.client.chatCompletion(
          this.client.defaultChatModel,
          messages,
          onStream,
          undefined,
          signal
        )
      : await this.client.chatCompletion(
          this.client.defaultChatModel,
          messages,
          onStream
        );

    return this.parseResponse(response, outLang);
  }

  private parseResponse(
    response: string,
    outputLanguage: OutputLanguage = "tr"
  ): MeetingNote {
    const cleaned = stripThinkingBlocks(response);
    const jsonStr = this.extractJSON(cleaned);
    const defaultIsEn =
      outputLanguage === "en" ||
      (outputLanguage === "auto" && detectEnglishLike(cleaned));

    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonStr);
    } catch {
      const repaired = this.repairJSON(jsonStr);
      try {
        parsed = JSON.parse(repaired);
        console.log("[NoteGen] JSON repaired successfully");
      } catch {
        const markdownNote = this.parseMarkdownFallback(cleaned, defaultIsEn);
        if (markdownNote) {
          console.log("[NoteGen] Parsed structured Markdown fallback");
          return markdownNote;
        }
        console.error("[NoteGen] JSON parse failed. Length:", response.length);
        console.error("[NoteGen] First 500 chars:", response.substring(0, 500));
        console.error(
          "[NoteGen] Last 500 chars:",
          response.substring(Math.max(0, response.length - 500))
        );
        throw new Error(
          defaultIsEn
            ? `Could not parse valid JSON from model (${response.length} chars). Tail: ...${response.substring(Math.max(0, response.length - 200))}`
            : `Modelden geçerli JSON alınamadı (${response.length} karakter). Yanıt sonu: ...${response.substring(Math.max(0, response.length - 200))}`
        );
      }
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      const markdownNote = this.parseMarkdownFallback(cleaned, defaultIsEn);
      if (markdownNote) return markdownNote;
      throw new Error(
        defaultIsEn
          ? "Model returned JSON that is not a meeting note object."
          : "Model beklenen toplantı notu nesnesi yerine farklı bir JSON döndürdü."
      );
    }

    const note = parsed as Record<string, unknown>;
    const unspecified = defaultIsEn ? "Not specified" : "Belirtilmedi";
    const untitled = defaultIsEn ? "Untitled Meeting" : "Başlıksız Toplantı";

    const participants = Array.isArray(note.participants)
      ? note.participants.map((p) => String(p).trim()).filter(Boolean)
      : typeof note.participants === "string" && note.participants.trim()
        ? note.participants
            .split(",")
            .map((p) => p.trim())
            .filter(Boolean)
        : [];

    return {
      meeting_title:
        typeof note.meeting_title === "string" && note.meeting_title.trim()
          ? note.meeting_title.trim()
          : untitled,
      date:
        typeof note.date === "string" && note.date.trim()
          ? note.date.trim()
          : new Date().toISOString().slice(0, 10),
      duration:
        typeof note.duration === "string" && note.duration.trim()
          ? note.duration.trim()
          : unspecified,
      participants,
      summary: typeof note.summary === "string" ? note.summary.trim() : "",
      topics: Array.isArray(note.topics)
        ? note.topics
            .map((t) => this.parseTopic(t, unspecified))
            .filter((t) => t.title || t.discussion || t.action_items.length > 0)
        : [],
      key_decisions: Array.isArray(note.key_decisions)
        ? note.key_decisions.map((d) => String(d).trim()).filter(Boolean)
        : [],
      open_questions: Array.isArray(note.open_questions)
        ? note.open_questions.map((q) => String(q).trim()).filter(Boolean)
        : [],
      next_steps: Array.isArray(note.next_steps)
        ? note.next_steps.map((s) => String(s).trim()).filter(Boolean)
        : [],
    };
  }

  private extractJSON(response: string): string {
    const trimmed = response.trim();

    const fenceMatch = trimmed.match(/```(?:json|JSON)?\s*\r?\n([\s\S]*?)```/);
    if (fenceMatch) {
      return fenceMatch[1].trim();
    }

    const openFenceStart = trimmed.indexOf("```");
    if (openFenceStart !== -1) {
      const contentStart = trimmed.indexOf("\n", openFenceStart);
      if (contentStart !== -1) {
        const afterFence = trimmed.substring(contentStart + 1).trim();
        if (afterFence.startsWith("{")) {
          return afterFence;
        }
      }
    }

    const firstBrace = trimmed.indexOf("{");
    const lastBrace = trimmed.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return trimmed.substring(firstBrace, lastBrace + 1);
    }
    if (firstBrace !== -1) {
      return trimmed.substring(firstBrace);
    }

    return trimmed;
  }

  private repairJSON(json: string): string {
    let s = normalizeSmartQuotes(json).trim();

    // Remove BOM if present
    s = s.replace(/^\uFEFF/, "");

    // Escape raw newlines/tabs/control chars inside JSON strings
    s = escapeControlCharsInsideStrings(s);

    // Strip trailing commas before closing brackets/braces
    s = s.replace(/,\s*([}\]])/g, "$1");

    // Walk string with a LIFO stack so nested truncation closes in exact reverse order
    const stack: Array<"}" | "]"> = [];
    let inString = false;
    let escape = false;

    for (const ch of s) {
      if (escape) {
        escape = false;
        continue;
      }
      if (ch === "\\" && inString) {
        escape = true;
        continue;
      }
      if (ch === '"') {
        inString = !inString;
        continue;
      }
      if (inString) continue;
      if (ch === "{") stack.push("}");
      else if (ch === "[") stack.push("]");
      else if (ch === "}" && stack[stack.length - 1] === "}") stack.pop();
      else if (ch === "]" && stack[stack.length - 1] === "]") stack.pop();
    }

    if (inString) {
      if (escape) s = s.slice(0, -1);
      s += '"';
    }

    // Remove dangling colon/comma at end before closing
    s = s.replace(/,\s*$/, "");
    s = s.replace(/:\s*$/, ': ""');

    while (stack.length > 0) {
      s += stack.pop();
    }

    // One more trailing comma pass after structural closure
    s = s.replace(/,\s*([}\]])/g, "$1");

    return s;
  }

  private parseMarkdownFallback(
    response: string,
    defaultIsEn: boolean
  ): MeetingNote | null {
    const trimmed = response.trim();
    if (!trimmed) return null;

    // Never hijack truncated/broken raw JSON objects as markdown
    if (trimmed.startsWith("{") && !/^#{1,3}\s+/m.test(trimmed)) {
      return null;
    }

    const hasHeading = /^#{1,3}\s+\S/m.test(trimmed);
    const hasCallout = /^>\s*\[!\w+\]/m.test(trimmed);
    if (!hasHeading && !hasCallout) {
      return null;
    }

    const unspecified = defaultIsEn ? "Not specified" : "Belirtilmedi";
    const untitled = defaultIsEn ? "Untitled Meeting" : "Başlıksız Toplantı";

    let title = untitled;
    let duration = unspecified;
    const participants: string[] = [];
    const summaryLines: string[] = [];
    const keyDecisions: string[] = [];
    const openQuestions: string[] = [];
    const nextSteps: string[] = [];
    const topics: Topic[] = [];
    const looseActionItems: ActionItem[] = [];

    type SectionKind =
      | "lead"
      | "summary"
      | "topics"
      | "decisions"
      | "actions"
      | "questions"
      | "next"
      | "other";

    let section: SectionKind = "lead";
    let currentTopic: Topic | null = null;

    const classifyHeading = (heading: string): SectionKind => {
      const h = heading.toLowerCase();
      if (/^(?:executive\s+)?summary|özet/.test(h)) return "summary";
      if (/topic|konu|agenda|gündem|discussion|tartışma/.test(h)) return "topics";
      if (/decision|karar/.test(h)) return "decisions";
      if (/action|aksiyon|task|görev|todo/.test(h)) return "actions";
      if (/question|soru|blocker|engel|risk/.test(h)) return "questions";
      if (/next\s*step|sonraki\s*adım|follow[\s-]*up|takip/.test(h)) return "next";
      return "other";
    };

    const parseBulletAction = (text: string): ActionItem => {
      const clean = text.replace(/^\[[ xX]\]\s*/, "").trim();
      // Matches "**Task** — @Assignee (Due: Date)" or "Task - Assignee (Date)"
      const m = clean.match(
        /^\*{0,2}(.+?)\*{0,2}\s+[—–-]\s+@?([^(\n]+?)(?:\s+\*?\((?:(?:Due|Vade):\s*)?([^)]+)\)\*?)?$/i
      );
      if (m) {
        return {
          task: m[1].trim(),
          assignee: m[2].trim() || unspecified,
          deadline: m[3]?.trim() || unspecified,
        };
      }
      const dOnly = clean.match(
        /^\*{0,2}(.+?)\*{0,2}\s+\*?\((?:(?:Due|Vade):\s*)?([^)]+)\)\*?$/i
      );
      if (dOnly) {
        return {
          task: dOnly[1].trim(),
          assignee: unspecified,
          deadline: dOnly[2].trim() || unspecified,
        };
      }
      return {
        task: clean.replace(/^\*\*|\*\*$/g, "").trim(),
        assignee: unspecified,
        deadline: unspecified,
      };
    };

    const lines = trimmed.split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line === "---") continue;

      const h1 = line.match(/^#\s+(.+)$/);
      if (h1 && title === untitled) {
        title = h1[1].trim();
        continue;
      }

      const callout = line.match(/^>\s*\[!([\w-]+)\]\s*(.*)$/);
      if (callout) {
        const cTitle = callout[2].trim() || callout[1];
        section = classifyHeading(cTitle);
        currentTopic = null;
        continue;
      }

      const h2 = line.match(/^##\s+(.+)$/);
      if (h2) {
        const headingText = h2[1].replace(/^[^\p{L}\p{N}]+/u, "").trim();
        section = classifyHeading(headingText);
        currentTopic = null;
        continue;
      }

      const h3 = line.match(/^###\s+(.+)$/);
      if (h3) {
        const topicTitle = h3[1].replace(/^\d+\.\s*/, "").trim();
        currentTopic = {
          title: topicTitle,
          timestamp: "",
          discussion: "",
          decisions: [],
          action_items: [],
        };
        topics.push(currentTopic);
        section = "topics";
        continue;
      }

      const cleanLine = line.replace(/^>\s*/, "").trim();
      if (!cleanLine) continue;

      // Metadata lines
      const partMatch = cleanLine.match(
        /^\*\*(?:Participants|Katılımcılar):\*\*\s*(.+)$/i
      );
      if (partMatch) {
        participants.push(
          ...partMatch[1]
            .split(",")
            .map((p) => p.trim())
            .filter(Boolean)
        );
        continue;
      }
      const durMatch = cleanLine.match(
        /\*\*(?:Duration|Süre):\*\*\s*([^·\n]+)/i
      );
      if (durMatch) {
        duration = durMatch[1].trim();
        continue;
      }

      const bulletMatch = cleanLine.match(/^[-*+]\s+(.+)$/);
      const numberedMatch = cleanLine.match(/^\d+\.\s+(.+)$/);
      const itemText = (bulletMatch?.[1] ?? numberedMatch?.[1] ?? "").trim();

      if (section === "summary") {
        summaryLines.push(itemText || cleanLine);
      } else if (section === "decisions") {
        if (itemText) keyDecisions.push(itemText);
        else keyDecisions.push(cleanLine);
      } else if (section === "actions") {
        const action = parseBulletAction(itemText || cleanLine);
        if (action.task) {
          if (currentTopic) currentTopic.action_items.push(action);
          else looseActionItems.push(action);
        }
      } else if (section === "questions") {
        openQuestions.push(itemText || cleanLine);
      } else if (section === "next") {
        nextSteps.push((itemText || cleanLine).replace(/^\[[ xX]\]\s*/, ""));
      } else if (section === "topics" && currentTopic) {
        const tsMatch = cleanLine.match(/^\*?(?:⏱\s*)?(\d{1,2}:\d{2}(?::\d{2})?)\*?$/);
        if (tsMatch && !currentTopic.timestamp) {
          currentTopic.timestamp = tsMatch[1];
        } else if (/^\[[ xX]\]\s+/.test(itemText)) {
          const action = parseBulletAction(itemText);
          if (action.task) currentTopic.action_items.push(action);
        } else {
          currentTopic.discussion = currentTopic.discussion
            ? `${currentTopic.discussion} ${itemText || cleanLine}`
            : itemText || cleanLine;
        }
      } else if (section === "lead") {
        summaryLines.push(itemText || cleanLine);
      }
    }

    if (looseActionItems.length > 0) {
      if (topics.length > 0) {
        topics[0].action_items.push(...looseActionItems);
      } else {
        topics.push({
          title: defaultIsEn ? "Action Items" : "Aksiyon Maddeleri",
          timestamp: "",
          discussion: "",
          decisions: [],
          action_items: looseActionItems,
        });
      }
    }

    const summary = summaryLines.join(" ").trim();
    const hasSubstance =
      Boolean(summary) ||
      topics.length > 0 ||
      keyDecisions.length > 0 ||
      openQuestions.length > 0 ||
      nextSteps.length > 0;

    if (!hasSubstance) return null;

    return {
      meeting_title: title,
      date: new Date().toISOString().slice(0, 10),
      duration,
      participants,
      summary,
      topics,
      key_decisions: keyDecisions,
      open_questions: openQuestions,
      next_steps: nextSteps,
    };
  }

  private parseTopic(raw: unknown, unspecified: string): Topic {
    const t = (raw && typeof raw === "object" ? raw : {}) as Record<
      string,
      unknown
    >;
    const rawActions = Array.isArray(t.action_items) ? t.action_items : [];
    const actionItems: ActionItem[] = rawActions
      .map((a: unknown): ActionItem => {
        if (typeof a === "string") {
          return {
            task: a.trim(),
            assignee: unspecified,
            deadline: unspecified,
          };
        }
        const item = (a && typeof a === "object" ? a : {}) as Record<
          string,
          unknown
        >;
        return {
          task: String(item.task ?? "").trim(),
          assignee: String(item.assignee ?? "").trim() || unspecified,
          deadline: String(item.deadline ?? "").trim() || unspecified,
        };
      })
      .filter((a) => a.task.length > 0);

    return {
      title: String(t.title ?? "").trim(),
      timestamp: String(t.timestamp ?? "").trim(),
      discussion: String(t.discussion ?? "").trim(),
      decisions: Array.isArray(t.decisions)
        ? t.decisions.map((d) => String(d).trim()).filter(Boolean)
        : [],
      action_items: actionItems,
    };
  }
}
