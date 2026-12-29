import type { MLPlatformClient, ChatMessage } from "./api";
import type { OutputLanguage } from "../types";

export type NoteReformatKind =
  | "executive-summary"
  | "follow-up-email"
  | "slack-update"
  | "jira-tasks"
  | "translate-en"
  | "translate-tr";

export interface NoteChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export interface NoteContext {
  title: string;
  noteMarkdown: string;
  transcript?: string;
}

export interface ReformatOption {
  id: NoteReformatKind;
  label: string;
  description: string;
}

export const REFORMAT_OPTIONS_TR: readonly ReformatOption[] = [
  {
    id: "executive-summary",
    label: "Yönetici Özeti",
    description: "5 maddede karar odaklı üst düzey özet",
  },
  {
    id: "follow-up-email",
    label: "Takip E-postası",
    description: "Konu satırı ve aksiyonlarla gönderime hazır e-posta",
  },
  {
    id: "slack-update",
    label: "Slack / Teams",
    description: "Kanal paylaşımına uygun taranabilir güncelleme",
  },
  {
    id: "jira-tasks",
    label: "Jira / Linear Görevleri",
    description: "Kabul kriterli yapılandırılmış görev kartları",
  },
  {
    id: "translate-en",
    label: "İngilizceye Çevir",
    description: "Notu akıcı ve profesyonel İngilizceye çevirir",
  },
  {
    id: "translate-tr",
    label: "Türkçeye Çevir",
    description: "Notu doğal ve akıcı Türkçeye çevirir",
  },
] as const;

export const REFORMAT_OPTIONS_EN: readonly ReformatOption[] = [
  {
    id: "executive-summary",
    label: "Executive Brief",
    description: "Crisp 5-point leadership summary with risks",
  },
  {
    id: "follow-up-email",
    label: "Follow-up Email",
    description: "Ready-to-send recap with subject & owners",
  },
  {
    id: "slack-update",
    label: "Slack / Teams",
    description: "Scannable channel update with bold & tasks",
  },
  {
    id: "jira-tasks",
    label: "Jira / Linear Tickets",
    description: "Structured tickets with acceptance criteria",
  },
  {
    id: "translate-en",
    label: "Translate to English",
    description: "Full note in crisp, professional English",
  },
  {
    id: "translate-tr",
    label: "Translate to Turkish",
    description: "Full note in natural, professional Turkish",
  },
] as const;

export const REFORMAT_OPTIONS: readonly ReformatOption[] = REFORMAT_OPTIONS_TR;

export function getReformatOptions(
  lang: "en" | "tr"
): readonly ReformatOption[] {
  return lang === "en" ? REFORMAT_OPTIONS_EN : REFORMAT_OPTIONS_TR;
}

const REFORMAT_PROMPTS_TR: Record<NoteReformatKind, string> = {
  "executive-summary": [
    "Bu toplantı notundan yöneticiler için doğrudan paylaşılabilir, son derece net bir Yönetici Özeti oluştur:",
    "- **Tek Satırlık Sonuç:** Toplantının en kritik çıktısı.",
    "- **Öne Çıkan 5 Madde:** Kararlar, ticari/teknik etki ve kritik kilometre taşları.",
    "- **Riskler ve Engeller:** Karar gerektiren veya takvimi etkileyen noktalar.",
    "- **Kritik Sonraki Adım:** En yakın vade ve sorumlu.",
    "Gereksiz dolgu cümleleri ekleme; yalnızca not ve transkriptteki gerçeklere dayan.",
  ].join("\n"),
  "follow-up-email": [
    "Katılımcılara doğrudan kopyalayıp gönderilebilecek profesyonel bir takip e-postası yaz:",
    "- **Konu:** Kısa, net ve toplantı başlığını yansıtan konu satırı.",
    "- Kısa açılış ve 2-3 cümlelik özet.",
    "- **Alınan Kararlar:** Madde işaretli net liste.",
    "- **Aksiyon Maddeleri:** Her madde için görev, sorumlu ve tarih.",
    "- **Açık Sorular / Sonraki Adım:** Kısa ve nazik kapanış.",
  ].join("\n"),
  "slack-update": [
    "Slack veya Microsoft Teams kanalına doğrudan yapıştırılmaya hazır, taranabilir bir güncelleme mesajı yaz:",
    "- Slack mrkdwn kullan: vurgular için *tek yıldız kalın*, maddeler için `•`, görevler için `☐`.",
    "- Kısa bölümler: *Özet*, *Kararlar*, *Aksiyonlar* (sorumlu ve vade ile), varsa *Açık Sorular*.",
    "- Uzun paragraf yazma; her satır 3 saniyede taranabilir olsun.",
  ].join("\n"),
  "jira-tasks": [
    "Toplantıdaki her aksiyon maddesini doğrudan Jira veya Linear'a yapıştırılabilecek görev kartlarına dönüştür.",
    "Her görev için tam olarak şu alanları ver:",
    "- **Özet (Title):** Emir kipiyle kısa görev başlığı",
    "- **Açıklama (Description):** Toplantı tartışmasına dayanan net bağlam",
    "- **Kabul Kriterleri (Acceptance Criteria):** Doğrulanabilir `- [ ]` kontrol maddeleri",
    "- **Sorumlu (Owner):** Atanan kişi veya Atanmadı",
    "- **Öncelik (Priority):** Yüksek / Orta / Düşük (toplantıdaki aciliyete göre)",
    "- **Vade (Due):** Belirtildiyse tarih, yoksa Belirtilmedi",
  ].join("\n"),
  "translate-en": [
    "Translate and adapt the meeting note below into crisp, idiomatic, professional English.",
    "Preserve the exact Markdown hierarchy, Obsidian callouts (translating callout titles into English), checkboxes, tables, owners, and dates.",
    "Do not add facts that are not in the source note.",
  ].join("\n"),
  "translate-tr": [
    "Aşağıdaki toplantı notunu doğal, akıcı ve profesyonel Türkçeye çevir (şapkalı a/i/u kullanma).",
    "Markdown başlık yapısını, Obsidian callout bloklarını (başlıkları Türkçeye uyarlayarak), onay kutularını, tabloları, sorumluları ve tarihleri koru.",
    "Kaynakta olmayan hiçbir bilgi ekleme.",
  ].join("\n"),
};

const REFORMAT_PROMPTS_EN: Record<NoteReformatKind, string> = {
  "executive-summary": [
    "Produce a crisp, leadership-ready Executive Brief ready to paste directly:",
    "- **Bottom Line:** One-sentence primary outcome.",
    "- **Top 5 Takeaways:** High-signal bullets covering decisions, impact, and key milestones.",
    "- **Risks & Blockers:** Escalations or unresolved items affecting delivery.",
    "- **Immediate Next Milestone:** Owner and target date if stated.",
    "Zero fluff; strictly grounded in the meeting note and transcript.",
  ].join("\n"),
  "follow-up-email": [
    "Write a ready-to-send follow-up email for meeting participants:",
    "- **Subject:** Clear, specific subject line.",
    "- Brief greeting and a crisp 2-3 sentence recap.",
    "- **Key Decisions:** Concise bulleted list.",
    "- **Action Items:** Task, owner, and due date for each item.",
    "- **Open Questions & Next Steps:** Concise, polite sign-off.",
  ].join("\n"),
  "slack-update": [
    "Write a scannable Slack / Microsoft Teams channel update ready to paste directly:",
    "- Use clean Slack mrkdwn: *bold* for headings/emphasis, `•` bullets, `☐` for tasks.",
    "- Keep sections tight: *Summary*, *Decisions*, *Action Items* (with @owner and due date), and *Open Questions* if any.",
    "- No walls of text; every line should be scannable in seconds.",
  ].join("\n"),
  "jira-tasks": [
    "Convert every action item from the meeting into ready-to-paste Jira / Linear ticket specs.",
    "For each ticket, include these exact fields:",
    "- **Summary:** Crisp imperative ticket title",
    "- **Description:** Concrete context grounded in the meeting discussion",
    "- **Acceptance Criteria:** Verifiable `- [ ]` checklist items",
    "- **Owner:** Assignee name or Unassigned",
    "- **Priority:** High / Medium / Low based on meeting urgency",
    "- **Due Date:** Stated deadline or Not specified",
  ].join("\n"),
  "translate-en": REFORMAT_PROMPTS_TR["translate-en"],
  "translate-tr": REFORMAT_PROMPTS_TR["translate-tr"],
};

function languageInstruction(lang?: OutputLanguage, isEnPrompt = false): string {
  if (lang === "en") {
    return isEnPrompt
      ? "Write your response in clear, natural English."
      : "Yanıtını akıcı ve profesyonel İngilizce ver.";
  }
  if (lang === "auto") {
    return isEnPrompt
      ? "Respond in the dominant language of the meeting content."
      : "Yanıtını toplantı içeriğinin baskın dilinde ver.";
  }
  return isEnPrompt
    ? "Write your response in natural, professional Turkish (avoid circumflex characters)."
    : "Yanıtını doğal ve profesyonel Türkçe ver (şapkalı a/i/u kullanma).";
}

function buildContextBlock(context: NoteContext, isEn: boolean): string {
  const parts = isEn
    ? [
        `Meeting Title: ${context.title}`,
        "",
        "## Meeting Note",
        context.noteMarkdown,
      ]
    : [
        `Toplantı Başlığı: ${context.title}`,
        "",
        "## Toplantı Notu",
        context.noteMarkdown,
      ];
  if (context.transcript?.trim()) {
    const trimmedTranscript = context.transcript.slice(0, 18000);
    parts.push("", isEn ? "## Transcript" : "## Transkript", trimmedTranscript);
  }
  return parts.join("\n");
}

export async function askNoteQuestion(
  client: MLPlatformClient,
  context: NoteContext,
  history: NoteChatMessage[],
  question: string,
  options: {
    outputLanguage?: OutputLanguage;
    onStream?: (partial: string) => void;
    signal?: AbortSignal;
  } = {}
): Promise<string> {
  const isEn = options.outputLanguage === "en";
  const systemPrompt = isEn
    ? [
        "You are MeetBrief's meeting assistant. Answer the user's question strictly using the meeting note and transcript (if provided) below.",
        "Never fabricate facts, names, dates, or numbers not present in the context; if the answer is not in the meeting content, state that clearly.",
        languageInstruction(options.outputLanguage, true),
        "",
        buildContextBlock(context, true),
      ].join("\n")
    : [
        "Sen MeetBrief toplantı asistanısın. Kullanıcının sorularını yalnızca aşağıda verilen toplantı notu ve (varsa) transkripte dayanarak yanıtla.",
        "Bağlamda olmayan bilgileri, tarihleri veya kararları uydurma; cevap toplantı içeriğinde yoksa bunu açıkça belirt.",
        languageInstruction(options.outputLanguage, false),
        "",
        buildContextBlock(context, false),
      ].join("\n");

  const messages: ChatMessage[] = [
    { role: "system", content: systemPrompt },
    ...history.map((m) => ({
      role: m.role,
      content: m.content,
    })),
    { role: "user", content: question },
  ];

  return client.chatCompletion(
    client.defaultChatModel,
    messages,
    options.onStream,
    undefined,
    options.signal
  );
}

export async function reformatNoteContent(
  client: MLPlatformClient,
  context: NoteContext,
  kind: NoteReformatKind,
  options: {
    outputLanguage?: OutputLanguage;
    onStream?: (partial: string) => void;
    signal?: AbortSignal;
  } = {}
): Promise<string> {
  const useDefaultLang = kind !== "translate-en" && kind !== "translate-tr";
  const isEn =
    kind === "translate-en" ||
    (kind !== "translate-tr" && options.outputLanguage === "en");

  const systemPrompt = isEn
    ? [
        "You are MeetBrief's meeting note transformation assistant.",
        "Use strictly verified facts from the provided meeting note and transcript—never hallucinate owners, dates, or decisions.",
        "Output only the ready-to-paste transformed content without meta-commentary.",
        useDefaultLang ? languageInstruction(options.outputLanguage, true) : "",
      ]
        .filter(Boolean)
        .join(" ")
    : [
        "Sen MeetBrief toplantı notu dönüştürme asistanısın.",
        "Yalnızca verilen toplantı notu ve transkriptteki gerçek bilgileri kullan; sorumlu, tarih veya karar uydurma.",
        "Giriş/açıklama eklemeden doğrudan yapıştırılmaya hazır dönüştürülmüş çıktıyı üret.",
        useDefaultLang
          ? languageInstruction(options.outputLanguage, false)
          : "",
      ]
        .filter(Boolean)
        .join(" ");

  const promptBody = isEn
    ? REFORMAT_PROMPTS_EN[kind]
    : REFORMAT_PROMPTS_TR[kind];

  const messages: ChatMessage[] = [
    { role: "system", content: systemPrompt },
    {
      role: "user",
      content: `${promptBody}\n\n${buildContextBlock(context, isEn)}`,
    },
  ];

  return client.chatCompletion(
    client.defaultChatModel,
    messages,
    options.onStream,
    undefined,
    options.signal
  );
}
