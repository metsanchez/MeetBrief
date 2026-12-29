import {
  Children,
  isValidElement,
  cloneElement,
  useState,
  useRef,
  useEffect,
  type ComponentType,
  type ReactNode,
} from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import {
  FileText,
  CheckCircle2,
  ListTodo,
  HelpCircle,
  Lightbulb,
  Pin,
  AlertTriangle,
  AlertOctagon,
  Copy,
  Check,
  type LucideProps,
} from "lucide-react";
import {
  parseMarkdownBlocks,
  sanitizeUrl,
  stripFrontmatter,
  type MarkdownUiLanguage,
} from "../utils/markdown";
import "../styles/notes.css";

interface Props {
  markdown: string;
  interactive?: boolean;
  uiLanguage?: MarkdownUiLanguage;
  onToggleCheckbox?: (index: number) => void;
}

const CHECKBOX_PREFIX_RE = /^\[([ xX])\]\s+/;
const META_LABEL_RE =
  /(?:\*\*)?(?:Participants|Duration|Date|Type|Katılımcılar|Süre|Tarih|Tür)(?:\*\*)?:/;
const NBSP = "\u00a0";
const NBHYPHEN = "\u2011";

function keepMetadataItemTogether(item: string): string {
  return item
    .replace(/:(\*\*)?\s+/g, (_match, stars: string | undefined) =>
      `:${stars ?? ""}${NBSP}`
    )
    .replace(
      /(\d)\s+(min|mins|minute|minutes|dk|dakika)\b/gi,
      `$1${NBSP}$2`
    )
    .replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, `$1${NBHYPHEN}$2${NBHYPHEN}$3`);
}

/** Keep each saved-note metadata item from breaking across lines. */
export function keepNoteMetadataTogether(markdown: string): string {
  return markdown.replace(/^[^\n]+$/gm, (line) => {
    if (!META_LABEL_RE.test(line)) return line;
    return line
      .split(/(\s+·\s+)/)
      .map((part) => (/^\s+·\s+$/.test(part) ? part : keepMetadataItemTogether(part)))
      .join("");
  });
}

const CALLOUT_ICONS: Record<string, ComponentType<LucideProps>> = {
  abstract: FileText,
  summary: FileText,
  check: CheckCircle2,
  success: CheckCircle2,
  todo: ListTodo,
  question: HelpCircle,
  tip: Lightbulb,
  note: Pin,
  warning: AlertTriangle,
  danger: AlertOctagon,
};

function resolveRendererLanguage(propLang?: MarkdownUiLanguage): MarkdownUiLanguage {
  if (propLang === "en" || propLang === "tr") return propLang;
  if (typeof document !== "undefined" && document.documentElement?.lang === "en") {
    return "en";
  }
  return "tr";
}

function applyStrikethrough(node: ReactNode): ReactNode {
  if (typeof node === "string") {
    if (!node.includes("~~")) return node;
    const parts = node.split(/(~~[^~]+~~)/g);
    return parts.map((part, i) => {
      if (part.startsWith("~~") && part.endsWith("~~") && part.length > 4) {
        return <del key={i}>{part.slice(2, -2)}</del>;
      }
      return part;
    });
  }
  if (Array.isArray(node)) {
    return node.map((child, i) => (
      <span key={i}>{applyStrikethrough(child)}</span>
    ));
  }
  return node;
}

function extractLeadingCheckbox(children: ReactNode): {
  found: boolean;
  checked: boolean;
  rest: ReactNode;
} {
  const arr = Children.toArray(children);
  if (arr.length === 0) {
    return { found: false, checked: false, rest: children };
  }

  const first = arr[0];
  if (typeof first === "string") {
    const match = first.match(CHECKBOX_PREFIX_RE);
    if (match) {
      const stripped = first.slice(match[0].length);
      const rest = stripped ? [stripped, ...arr.slice(1)] : arr.slice(1);
      return {
        found: true,
        checked: match[1].toLowerCase() === "x",
        rest,
      };
    }
  }

  // Handle loose lists where react-markdown wraps content in <p>
  if (isValidElement<{ children?: ReactNode }>(first) && first.type === "p") {
    const inner = extractLeadingCheckbox(first.props.children);
    if (inner.found) {
      const cloned = cloneElement(first, {}, inner.rest);
      return {
        found: true,
        checked: inner.checked,
        rest: [cloned, ...arr.slice(1)],
      };
    }
  }

  return { found: false, checked: false, rest: children };
}

function extractTextContent(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractTextContent).join("");
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractTextContent(node.props.children);
  }
  return "";
}

function CodeBlock({
  children,
  lang,
}: {
  children: ReactNode;
  lang: MarkdownUiLanguage;
}) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  let codeLang = "";
  const arr = Children.toArray(children);
  const first = arr[0];
  if (isValidElement<{ className?: string }>(first) && first.props.className) {
    const match = first.props.className.match(/language-([\w-]+)/);
    if (match) codeLang = match[1];
  }

  const rawCode = extractTextContent(children).replace(/\n$/, "");
  const isEn = lang === "en";

  async function handleCopy() {
    if (!rawCode) return;
    try {
      await navigator.clipboard.writeText(rawCode);
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        setCopied(false);
      }, 1800);
    } catch {
      /* clipboard non-critical */
    }
  }

  return (
    <div className="md-code-block">
      <div className="md-code-header">
        <span className="md-code-lang">{codeLang || (isEn ? "code" : "kod")}</span>
        <button
          type="button"
          className={`md-code-copy ${copied ? "copied" : ""}`}
          onClick={handleCopy}
          aria-label={isEn ? "Copy code" : "Kodu kopyala"}
        >
          {copied ? (
            <Check size={12} strokeWidth={2} aria-hidden="true" />
          ) : (
            <Copy size={12} strokeWidth={1.75} aria-hidden="true" />
          )}
          <span>
            {copied
              ? isEn
                ? "Copied"
                : "Kopyalandı"
              : isEn
                ? "Copy"
                : "Kopyala"}
          </span>
        </button>
      </div>
      <pre>{children}</pre>
    </div>
  );
}

function createComponents(
  counter: { current: number },
  interactive: boolean,
  lang: MarkdownUiLanguage,
  onToggleCheckbox?: (index: number) => void
): Components {
  return {
    li: ({ children }) => {
      const parsed = extractLeadingCheckbox(children);
      if (!parsed.found) {
        return <li>{children}</li>;
      }

      const idx = counter.current++;
      return (
        <li className={`md-task-item ${parsed.checked ? "checked" : ""}`}>
          <label className="md-task-label">
            <input
              type="checkbox"
              className="md-task-checkbox"
              checked={parsed.checked}
              disabled={!interactive}
              onChange={() => onToggleCheckbox?.(idx)}
            />
            <span className="md-task-text">{parsed.rest}</span>
          </label>
        </li>
      );
    },
    p: ({ children }) => {
      const transformed = Children.map(children, (child) =>
        typeof child === "string" ? applyStrikethrough(child) : child
      );
      return <p>{transformed}</p>;
    },
    a: ({ href, children }) => {
      const safe = href ? sanitizeUrl(href) : null;
      if (!safe) {
        return <span>{children}</span>;
      }
      const isExternal = /^https?:/i.test(safe);
      return (
        <a
          href={safe}
          target={isExternal ? "_blank" : undefined}
          rel={isExternal ? "noopener noreferrer" : undefined}
        >
          {children}
        </a>
      );
    },
    pre: ({ children }) => <CodeBlock lang={lang}>{children}</CodeBlock>,
  };
}

function InlineMarkdown({ text }: { text: string }) {
  return (
    <ReactMarkdown
      components={{
        p: ({ children }) => (
          <>
            {Children.map(children, (child) =>
              typeof child === "string" ? applyStrikethrough(child) : child
            )}
          </>
        ),
        a: ({ href, children }) => {
          const safe = href ? sanitizeUrl(href) : null;
          if (!safe) return <span>{children}</span>;
          const isExternal = /^https?:/i.test(safe);
          return (
            <a
              href={safe}
              target={isExternal ? "_blank" : undefined}
              rel={isExternal ? "noopener noreferrer" : undefined}
            >
              {children}
            </a>
          );
        },
      }}
    >
      {text}
    </ReactMarkdown>
  );
}

export function MarkdownRenderer({
  markdown,
  interactive = false,
  uiLanguage,
  onToggleCheckbox,
}: Props) {
  const lang = resolveRendererLanguage(uiLanguage);
  const { body } = stripFrontmatter(markdown);
  const blocks = parseMarkdownBlocks(body, lang);
  const counter = { current: 0 };
  const components = createComponents(
    counter,
    interactive,
    lang,
    onToggleCheckbox
  );

  if (blocks.length === 0) {
    return null;
  }

  return (
    <div className="rich-markdown">
      {blocks.map((block, i) => {
        if (block.type === "callout") {
          const CalloutIcon =
            CALLOUT_ICONS[block.calloutType.toLowerCase()] ?? Pin;
          return (
            <div key={i} className={`md-callout ${block.className}`}>
              <div className="md-callout-title">
                <span className="md-callout-icon" aria-hidden="true">
                  <CalloutIcon size={15} strokeWidth={1.75} />
                </span>
                <span>{block.title}</span>
              </div>
              <div className="md-callout-body">
                <ReactMarkdown components={components}>
                  {block.content}
                </ReactMarkdown>
              </div>
            </div>
          );
        }

        if (block.type === "table") {
          return (
            <div key={i} className="md-table-wrap">
              <table className="md-table">
                <thead>
                  <tr>
                    {block.headers.map((header, hi) => (
                      <th
                        key={hi}
                        style={{ textAlign: block.alignments[hi] ?? "left" }}
                      >
                        <InlineMarkdown text={header} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, ri) => (
                    <tr key={ri}>
                      {row.map((cell, ci) => (
                        <td
                          key={ci}
                          style={{ textAlign: block.alignments[ci] ?? "left" }}
                        >
                          <InlineMarkdown text={cell} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        return (
          <ReactMarkdown key={i} components={components}>
            {keepNoteMetadataTogether(block.content)}
          </ReactMarkdown>
        );
      })}
    </div>
  );
}
