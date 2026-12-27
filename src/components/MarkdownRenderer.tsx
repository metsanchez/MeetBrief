import { Children, isValidElement, cloneElement, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import { parseMarkdownBlocks, stripFrontmatter } from "../utils/markdown";

interface Props {
  markdown: string;
  interactive?: boolean;
  onToggleCheckbox?: (index: number) => void;
}

const CHECKBOX_PREFIX_RE = /^\[([ xX])\]\s+/;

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

function createComponents(
  counter: { current: number },
  interactive: boolean,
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
  };
}

function InlineMarkdown({ text }: { text: string }) {
  const transformed = text.includes("~~") ? text : text;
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
      }}
    >
      {transformed}
    </ReactMarkdown>
  );
}

export function MarkdownRenderer({
  markdown,
  interactive = false,
  onToggleCheckbox,
}: Props) {
  const { body } = stripFrontmatter(markdown);
  const blocks = parseMarkdownBlocks(body);
  const counter = { current: 0 };
  const components = createComponents(counter, interactive, onToggleCheckbox);

  if (blocks.length === 0) {
    return null;
  }

  return (
    <div className="rich-markdown">
      {blocks.map((block, i) => {
        if (block.type === "callout") {
          return (
            <div key={i} className={`md-callout ${block.className}`}>
              <div className="md-callout-title">
                <span aria-hidden="true">{block.emoji}</span>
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
            {block.content}
          </ReactMarkdown>
        );
      })}
    </div>
  );
}
