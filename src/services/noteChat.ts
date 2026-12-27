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

export const REFORMAT_OPTIONS: readonly ReformatOption[] = [
  {
    id: "executive-summary",
    label: "Yönetici Özeti",
    description: "5 maddede kısa üst düzey özet",
  },
  {
    id: "follow-up-email",
    label: "Takip E-postası",
    description: "Katılımcılara gönderime hazır e-posta",
  },
  {
    id: "slack-update",
    label: "Slack / Teams",
    description: "Kanal paylaşımına uygun kısa güncelleme",
  },
  {
    id: "jira-tasks",
    label: "Görev Listesi",
    description: "Jira / Linear formatında aksiyon maddeleri",
  },
  {
    id: "translate-en",
    label: "İngilizce Özet",
    description: "Notu profesyonel İngilizceye çevirir",
  },
  {
    id: "translate-tr",
    label: "Türkçe Özet",
    description: "Notu net ve akıcı Türkçeye çevirir",
  },
] as const;

const REFORMAT_PROMPTS: Record<NoteReformatKind, string> = {
  "executive-summary":
    "Bu toplantı notundan yöneticiler için en kritik 5 maddeyi içeren çok kısa, net ve karar odaklı bir Yönetici Özeti oluştur. Başlık, ana sonuç, kararlar ve riskler yer alsın.",
  "follow-up-email":
    "Bu toplantının katılımcılarına gönderilebilecek profesyonel bir takip e-postası yaz. Konu satırı, kısa özet, alınan kararlar ve sorumlu/tarih bilgileriyle aksiyon maddelerini ekle.",
  "slack-update":
    "Slack veya Microsoft Teams kanalında paylaşılmaya uygun, kısa, taranabilir, emoji destekli ve *kalın* vurgulu bir toplantı güncelleme mesajı yaz.",
  "jira-tasks":
    "Toplantıdaki aksiyon maddelerini Jira / Linear task formatında listele. Her madde için: Başlık, Açıklama, Sorumlu, Öncelik tahmini ve Vade bilgisi ver.",
  "translate-en":
    "Translate and adapt the meeting note below into clear, professional English while preserving its Markdown structure, decisions, and action items.",
  "translate-tr":
    "Aşağıdaki toplantı notunu Markdown yapısını, kararları ve aksiyon maddelerini koruyarak akıcı ve profesyonel Türkçeye çevir.",
};

function languageInstruction(lang?: OutputLanguage): string {
  if (lang === "en") return "Yanıtını İngilizce ver.";
  if (lang === "auto") return "Yanıtını toplantı içeriğinin baskın dilinde ver.";
  return "Yanıtını Türkçe ver.";
}

function buildContextBlock(context: NoteContext): string {
  const parts = [`Toplantı Başlığı: ${context.title}`, "", "## Toplantı Notu", context.noteMarkdown];
  if (context.transcript?.trim()) {
    const trimmedTranscript = context.transcript.slice(0, 18000);
    parts.push("", "## Transkript", trimmedTranscript);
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
  const systemPrompt = [
    "Sen MeetBrief toplantı asistanısın. Kullanıcının sorularını yalnızca aşağıda verilen toplantı notu ve (varsa) transkripte dayanarak yanıtla.",
    "Bağlamda olmayan bilgileri uydurma; emin değilsen açıkça belirt.",
    languageInstruction(options.outputLanguage),
    "",
    buildContextBlock(context),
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
  const systemPrompt = [
    "Sen MeetBrief toplantı notu dönüştürme asistanısın.",
    "Yalnızca verilen toplantı notu ve transkriptteki gerçek bilgileri kullan.",
    useDefaultLang ? languageInstruction(options.outputLanguage) : "",
  ]
    .filter(Boolean)
    .join(" ");

  const messages: ChatMessage[] = [
    { role: "system", content: systemPrompt },
    {
      role: "user",
      content: `${REFORMAT_PROMPTS[kind]}\n\n${buildContextBlock(context)}`,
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
