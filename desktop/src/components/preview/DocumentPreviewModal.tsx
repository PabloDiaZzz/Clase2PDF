import { ExternalLink, FileEdit, FileText, X } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { basename } from "@/lib/format";
import { openLocalFile, readPdfBytes, readTextFile } from "@/services/engine.api";

interface DocumentPreviewModalProps {
  open: boolean;
  paths: string[];
  onClose: () => void;
  onEditMarkdown?: (mdPath: string) => void;
}

function renderInline(text: string): ReactNode[] {
  const tokens: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let k = 0;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const raw = match[0];
    if (raw.startsWith("**") && raw.endsWith("**")) {
      tokens.push(
        <strong key={k++} className="font-semibold text-ink dark:text-ink-dark">
          {raw.slice(2, -2)}
        </strong>,
      );
    } else if (raw.startsWith("`") && raw.endsWith("`")) {
      tokens.push(
        <code
          key={k++}
          className="rounded-sm bg-surface px-1.5 py-0.5 font-mono text-[12px] text-primary dark:bg-surface-dark dark:text-primary-dark"
        >
          {raw.slice(1, -1)}
        </code>,
      );
    } else if (raw.startsWith("*") && raw.endsWith("*")) {
      tokens.push(
        <em key={k++} className="italic">
          {raw.slice(1, -1)}
        </em>,
      );
    }
    lastIndex = pattern.lastIndex;
  }
  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

function MarkdownPreview({ text }: { text: string }) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (line.trim().startsWith("```")) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push(
        <pre
          key={key++}
          className="overflow-x-auto rounded-md border border-border bg-surface p-3 font-mono text-xs text-ink dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
        >
          <code>{codeLines.join("\n")}</code>
        </pre>,
      );
      continue;
    }

    if (!line.trim()) {
      i += 1;
      continue;
    }

    if (/^---+$/.test(line.trim())) {
      blocks.push(<hr key={key++} className="border-border dark:border-border-dark" />);
      i += 1;
      continue;
    }

    if (line.startsWith("# ")) {
      blocks.push(
        <h1 key={key++} className="text-xl font-bold tracking-tight text-ink dark:text-ink-dark">
          {renderInline(line.slice(2))}
        </h1>,
      );
      i += 1;
      continue;
    }

    if (line.startsWith("## ")) {
      blocks.push(
        <h2 key={key++} className="mt-4 text-base font-semibold text-ink dark:text-ink-dark">
          {renderInline(line.slice(3))}
        </h2>,
      );
      i += 1;
      continue;
    }

    if (line.startsWith("### ")) {
      blocks.push(
        <h3 key={key++} className="mt-3 text-sm font-semibold text-ink dark:text-ink-dark">
          {renderInline(line.slice(4))}
        </h3>,
      );
      i += 1;
      continue;
    }

    if (line.startsWith("> ")) {
      blocks.push(
        <blockquote
          key={key++}
          className="border-l-2 border-primary/50 pl-3 text-sm text-ink-muted italic dark:border-primary-dark/50 dark:text-ink-muted-dark"
        >
          {renderInline(line.slice(2))}
        </blockquote>,
      );
      i += 1;
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ul key={key++} className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-ink dark:text-ink-dark">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ol key={key++} className="list-decimal space-y-1 pl-5 text-sm leading-relaxed text-ink dark:text-ink-dark">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].startsWith("#") &&
      !lines[i].startsWith("> ") &&
      !lines[i].trim().startsWith("```") &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    blocks.push(
      <p key={key++} className="text-sm leading-relaxed text-ink dark:text-ink-dark">
        {renderInline(paraLines.join(" "))}
      </p>,
    );
  }

  return <div className="mx-auto flex max-w-3xl flex-col gap-3">{blocks}</div>;
}

export function DocumentPreviewModal({
  open,
  paths,
  onClose,
  onEditMarkdown,
}: DocumentPreviewModalProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mdContent, setMdContent] = useState<string | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);

  const currentPath = paths[activeIdx] ?? paths[0] ?? "";
  const isPdf = currentPath.toLowerCase().endsWith(".pdf");
  const isMd = currentPath.toLowerCase().endsWith(".md");

  useEffect(() => {
    setActiveIdx(0);
  }, [paths]);

  useEffect(() => {
    if (!open) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, open]);

  useEffect(() => {
    if (!open || !currentPath) return;
    let cancelled = false;
    let createdUrl: string | null = null;

    setLoading(true);
    setError(null);
    setMdContent(null);
    setPdfUrl(null);

    void (async () => {
      try {
        if (isPdf) {
          const bytes = await readPdfBytes(currentPath);
          if (cancelled) return;
          if (!bytes) {
            setError("La vista previa de PDF local solo está disponible en la app de escritorio.");
          } else {
            const copy = new Uint8Array(bytes);
            const blob = new Blob([copy], { type: "application/pdf" });
            createdUrl = URL.createObjectURL(blob);
            setPdfUrl(createdUrl);
          }
        } else if (isMd) {
          const txt = await readTextFile(currentPath);
          if (cancelled) return;
          setMdContent(txt);
        } else {
          setError("Este formato no admite vista previa integrada. Usa 'Abrir fuera'.");
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [currentPath, isMd, isPdf, open]);

  if (!open || paths.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-modal-title"
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) onClose();
      }}
    >
      <div className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-border bg-surface-elevated shadow-xl dark:border-border-dark dark:bg-surface-elevated-dark">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5 dark:border-border-dark">
          <div className="min-w-0">
            <h2 id="preview-modal-title" className="truncate text-base font-semibold text-ink dark:text-ink-dark">
              Vista previa — {basename(currentPath)}
            </h2>
            <p className="truncate font-mono text-xs text-ink-muted dark:text-ink-muted-dark">{currentPath}</p>
          </div>
          <div className="flex items-center gap-2">
            {isMd && onEditMarkdown ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditMarkdown(currentPath);
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:border-primary dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
              >
                <FileEdit className="h-3.5 w-3.5" aria-hidden="true" />
                Editar
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => void openLocalFile(currentPath)}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-primary-hover dark:bg-primary-dark"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              Abrir fuera
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-ink-muted hover:bg-surface hover:text-ink dark:text-ink-muted-dark dark:hover:bg-surface-dark dark:hover:text-ink-dark"
              aria-label="Cerrar vista previa"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {paths.length > 1 ? (
          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-border bg-surface px-5 py-2 dark:border-border-dark dark:bg-surface-dark">
            {paths.map((p, idx) => (
              <button
                key={p}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                  idx === activeIdx
                    ? "bg-primary/12 text-primary dark:bg-primary-dark/15 dark:text-primary-dark"
                    : "text-ink-muted hover:text-ink dark:text-ink-muted-dark dark:hover:text-ink-dark",
                )}
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                {basename(p)}
              </button>
            ))}
          </div>
        ) : null}

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="flex h-full items-center justify-center text-sm text-ink-muted dark:text-ink-muted-dark">
              Cargando documento…
            </div>
          ) : error ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
              <p className="max-w-md text-sm text-ink-muted dark:text-ink-muted-dark">{error}</p>
              <button
                type="button"
                onClick={() => void openLocalFile(currentPath)}
                className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-xs font-medium text-white hover:bg-primary-hover dark:bg-primary-dark"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                Abrir con aplicación externa
              </button>
            </div>
          ) : pdfUrl ? (
            <iframe
              title={basename(currentPath)}
              src={pdfUrl}
              className="h-full w-full rounded-md border border-border bg-white dark:border-border-dark"
            />
          ) : mdContent !== null ? (
            <MarkdownPreview text={mdContent} />
          ) : null}
        </div>
      </div>
    </div>
  );
}
