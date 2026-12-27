import { MLPlatformClient, type ChatMessage } from "./api";
import type {
  CustomTemplate,
  MeetingNote,
  MeetingType,
  OutputLanguage,
  RecordingBookmark,
} from "../types";

export interface GenerateNotesOptions {
  outputLanguage?: OutputLanguage;
  customTemplates?: CustomTemplate[];
  bookmarks?: RecordingBookmark[];
}

const BOOKMARK_KIND_LABELS: Record<string, string> = {
  highlight: "Önemli An",
  decision: "Karar",
  action: "Aksiyon",
  question: "Soru",
  note: "Not",
};

const BASE_PROMPT = `Sen bir toplantı notu asistanısın. Sana verilen toplantı transkriptini analiz edip yapılandırılmış notlar üreteceksin.

Transkript iki kaynaktan gelebilir:
- [Karşı taraf]: Toplantıdaki diğer katılımcıların sesleri (sistem sesi üzerinden yakalanmış)
- [Ben]: Kullanıcının kendi sesi (mikrofon üzerinden yakalanmış)

Bu iki kaynak aynı zaman dilimini temsil eder. Tekrar eden veya örtüşen içerikleri tekilleştir, kronolojik bir akış oluştur.

Çıktını SADECE aşağıdaki JSON formatında ver, başka hiçbir metin ekleme:

{
  "meeting_title": "Toplantı başlığı",
  "duration": "süre",
  "participants": ["Konuşmacı isimleri"],
  "summary": "2-3 cümlelik toplantı özeti",
  "topics": [
    {
      "title": "Konu başlığı",
      "timestamp": "dakika:saniye formatında yaklaşık zaman",
      "discussion": "Konu hakkında tartışılan noktaların özeti",
      "decisions": ["Alınan kararlar"],
      "action_items": [
        { "task": "Yapılacak iş", "assignee": "Sorumlu kişi", "deadline": "Teslim tarihi" }
      ]
    }
  ],
  "key_decisions": ["Toplantı genelindeki önemli kararlar"],
  "open_questions": ["Cevaplanmamış veya ertelenen sorular"],
  "next_steps": ["Sonraki adımlar ve sorumluluklar"]
}

Kurallar:
- Türkçe yaz
- [Ben] etiketli kısımlar kullanıcının kendi sözleridir, [Karşı taraf] ise diğer katılımcılardır
- İki kaynaktaki örtüşen/tekrar eden cümleleri tekilleştir
- Özeti kısa ve öz tut — uzun toplantılarda bile 5-7 konu başlığını geçme
- Karar ve aksiyon maddelerini net ve kısa yaz
- Belirsiz bilgileri "Belirtilmedi" olarak işaretle`;

const TEMPLATE_ADDITIONS: Record<MeetingType, string> = {
  general: "",
  standup: `

Ek kurallar (Standup):
- Her katılımcı için "Dün yaptıkları", "Bugün yapacakları" ve "Engelleyiciler" şeklinde madde madde listele.
- topics bölümünde her katılımcıyı ayrı bir konu başlığı olarak ele al.
- Kısa ve öz tut, standup notları genellikle 1-2 paragrafı geçmez.`,
  retrospective: `

Ek kurallar (Retrospektif):
- "İyi giden şeyler", "Geliştirilecek alanlar" ve "Aksiyon maddeleri" başlıkları altında grupla.
- Takımın genel duygu durumunu ve motivasyonunu özetle.
- Somut iyileştirme önerilerini action_items olarak yaz.`,
  "one-on-one": `

Ek kurallar (1:1):
- Kariyer gelişimi, engeller, geri bildirim ve kişisel hedefler gibi başlıklara odaklan.
- Gizli ve kişisel bilgileri dikkatli yaz.
- Sonraki 1:1 için takip edilecek konuları next_steps olarak belirt.`,
  planning: `

Ek kurallar (Planlama):
- Sprint/proje hedeflerini açıkça listele.
- Story point veya efor tahminlerini varsa kaydet.
- Bağımlılıkları ve riskleri belirt.
- Her task için sorumlu kişi ve tahmini süre atanmalı.`,
};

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
    const builtinAddition = TEMPLATE_ADDITIONS[meetingType as keyof typeof TEMPLATE_ADDITIONS] ?? "";
    const customTemplate = options?.customTemplates?.find((t) => t.id === meetingType);
    const customAddition = customTemplate
      ? `\n\nEk kurallar (${customTemplate.name}):\n${customTemplate.promptInstructions}`
      : "";

    let languageRule = "";
    if (options?.outputLanguage === "en") {
      languageRule = "\n\nDil kuralı: Çıktıdaki tüm alanları (başlık, özet, konular, kararlar, aksiyon maddeleri, sorular, sonraki adımlar) profesyonel İngilizce yaz.";
    } else if (options?.outputLanguage === "auto") {
      languageRule = "\n\nDil kuralı: Çıktıdaki tüm alanları transkriptin baskın dilinde yaz.";
    }

    const systemPrompt = BASE_PROMPT + builtinAddition + customAddition + languageRule;

    let userContent = `Aşağıdaki toplantı transkriptini analiz et ve yapılandırılmış notlar üret:\n\n${transcript}`;
    if (options?.bookmarks && options.bookmarks.length > 0) {
      const bmLines = options.bookmarks.map(
        (b) =>
          `- [${b.formattedTime}] (${BOOKMARK_KIND_LABELS[b.kind] ?? "Not"}): ${b.text || "Önemli an olarak işaretlendi"}`
      );
      userContent += `\n\n[Kullanıcı Yer İmleri ve Canlı Notlar]\nKullanıcı toplantı sırasında şu anları özel olarak işaretledi. Bu noktaları özet, kararlar ve aksiyon maddelerinde mutlaka dikkate al:\n${bmLines.join("\n")}`;
    }

    const messages: ChatMessage[] = [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: userContent,
      },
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

    return this.parseResponse(response);
  }

  private parseResponse(response: string): MeetingNote {
    const jsonStr = this.extractJSON(response);

    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonStr);
    } catch {
      const repaired = this.repairJSON(jsonStr);
      try {
        parsed = JSON.parse(repaired);
        console.log("[NoteGen] JSON repaired successfully");
      } catch (e2) {
        console.error("[NoteGen] JSON parse failed. Length:", response.length);
        console.error("[NoteGen] First 500 chars:", response.substring(0, 500));
        console.error("[NoteGen] Last 500 chars:", response.substring(response.length - 500));
        throw new Error(
          `Modelden geçerli JSON alınamadı (${response.length} karakter). Yanıt sonu: ...${response.substring(response.length - 200)}`
        );
      }
    }

    const note = parsed as Record<string, unknown>;
    return {
      meeting_title: String(note.meeting_title ?? "Başlıksız Toplantı"),
      date: String(note.date ?? new Date().toISOString().slice(0, 10)),
      duration: String(note.duration ?? "Belirtilmedi"),
      participants: Array.isArray(note.participants)
        ? note.participants.map(String)
        : [],
      summary: String(note.summary ?? ""),
      topics: Array.isArray(note.topics)
        ? note.topics.map(this.parseTopic)
        : [],
      key_decisions: Array.isArray(note.key_decisions)
        ? note.key_decisions.map(String)
        : [],
      open_questions: Array.isArray(note.open_questions)
        ? note.open_questions.map(String)
        : [],
      next_steps: Array.isArray(note.next_steps)
        ? note.next_steps.map(String)
        : [],
    };
  }

  private extractJSON(response: string): string {
    const trimmed = response.trim();

    const fenceStart = trimmed.indexOf("```");
    if (fenceStart !== -1) {
      const contentStart = trimmed.indexOf("\n", fenceStart);
      if (contentStart !== -1) {
        const fenceEnd = trimmed.lastIndexOf("```");
        if (fenceEnd > contentStart) {
          return trimmed.substring(contentStart + 1, fenceEnd).trim();
        }
        return trimmed.substring(contentStart + 1).trim();
      }
    }

    const firstBrace = trimmed.indexOf("{");
    const lastBrace = trimmed.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return trimmed.substring(firstBrace, lastBrace + 1);
    }

    return trimmed;
  }

  private repairJSON(json: string): string {
    let s = json.trim();

    s = s.replace(/,\s*([}\]])/g, "$1");

    let braces = 0;
    let brackets = 0;
    let inString = false;
    let escape = false;
    for (const ch of s) {
      if (escape) { escape = false; continue; }
      if (ch === "\\") { escape = true; continue; }
      if (ch === '"') { inString = !inString; continue; }
      if (inString) continue;
      if (ch === "{") braces++;
      if (ch === "}") braces--;
      if (ch === "[") brackets++;
      if (ch === "]") brackets--;
    }

    if (inString) s += '"';

    s = s.replace(/,\s*$/, "");

    while (brackets > 0) { s += "]"; brackets--; }
    while (braces > 0) { s += "}"; braces--; }

    return s;
  }

  private parseTopic(raw: unknown): import("../types").Topic {
    const t = raw as Record<string, unknown>;
    return {
      title: String(t.title ?? ""),
      timestamp: String(t.timestamp ?? ""),
      discussion: String(t.discussion ?? ""),
      decisions: Array.isArray(t.decisions) ? t.decisions.map(String) : [],
      action_items: Array.isArray(t.action_items)
        ? t.action_items.map((a: unknown) => {
            const item = a as Record<string, unknown>;
            return {
              task: String(item.task ?? ""),
              assignee: String(item.assignee ?? "Belirtilmedi"),
              deadline: String(item.deadline ?? "Belirtilmedi"),
            };
          })
        : [],
    };
  }
}
