import { CheckCircle2, ExternalLink, FileEdit, Save, X } from "lucide-react";
import { useEffect, useState } from "react";
import { InfoTip } from "@/components/ui/InfoTip";
import { basename } from "@/lib/format";
import { openLocalFile, readTextFile, renderMarkdown, writeTextFile } from "@/services/engine.api";
import type { ExportFormat } from "@/types/pipeline.types";

interface MarkdownEditorModalProps {
  open: boolean;
  mdPaths: string[];
  outputDir: string;
  onClose: () => void;
  onExported?: (newOutputs: string[]) => void;
}

export function MarkdownEditorModal({
  open,
  mdPaths,
  outputDir,
  onClose,
  onExported,
}: MarkdownEditorModalProps) {
  const [selectedPath, setSelectedPath] = useState(mdPaths[0] ?? "");
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formats, setFormats] = useState<ExportFormat[]>(["pdf"]);
  const [exported, setExported] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const first = mdPaths[0] ?? "";
    setSelectedPath(first);
    setExported([]);
    setError(null);
  }, [open, mdPaths]);

  useEffect(() => {
    if (!open || !selectedPath) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    void readTextFile(selectedPath)
      .then((txt) => {
        if (!cancelled) setContent(txt);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, selectedPath]);

  useEffect(() => {
    if (!open) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const toggleFmt = (fmt: ExportFormat) => {
    setFormats((prev) => {
      if (prev.includes(fmt)) {
        return prev.length === 1 ? prev : prev.filter((f) => f !== fmt);
      }
      return [...prev, fmt];
    });
  };

  const handleSaveAndExport = async () => {
    if (!selectedPath) return;
    setSaving(true);
    setError(null);
    try {
      await writeTextFile(selectedPath, content);
      const out = await renderMarkdown(selectedPath, outputDir, formats);
      setExported(out);
      onExported?.(out);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="md-editor-title"
    >
      <div className="flex h-[85vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-border bg-surface-elevated shadow-xl dark:border-border-dark dark:bg-surface-elevated-dark">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3 dark:border-border-dark">
          <div className="flex items-center gap-2.5">
            <FileEdit className="h-4 w-4 text-primary dark:text-primary-dark" aria-hidden="true" />
            <h2 id="md-editor-title" className="text-sm font-bold text-ink dark:text-ink-dark">
              Editor y re-exportación rápida
            </h2>
            <InfoTip
              label="Editor Markdown"
              align="left"
              what="Permite corregir palabras, títulos o listas del Markdown generado y volver a exportar a PDF, Word, Obsidian o Notion."
              when="Úsalo para retocar detalles en 2 segundos sin volver a transcribir ni gastar cuota de Gemini."
            />
          </div>

          <div className="flex items-center gap-2">
            {mdPaths.length > 1 ? (
              <select
                value={selectedPath}
                onChange={(e) => setSelectedPath(e.target.value)}
                className="rounded-md border border-border bg-surface px-2.5 py-1 text-xs text-ink dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
              >
                {mdPaths.map((p) => (
                  <option key={p} value={p}>
                    {basename(p)}
                  </option>
                ))}
              </select>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1 text-ink-muted hover:bg-surface dark:text-ink-muted-dark dark:hover:bg-surface-dark"
              aria-label="Cerrar editor"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-2">
          <div className="flex min-h-0 flex-col border-b border-border lg:border-r lg:border-b-0 dark:border-border-dark">
            <div className="border-b border-border bg-surface px-4 py-1.5 text-xs font-medium text-ink-muted dark:border-border-dark dark:bg-surface-dark dark:text-ink-muted-dark">
              Markdown editable
            </div>
            {loading ? (
              <p className="p-4 text-xs text-ink-muted dark:text-ink-muted-dark">Cargando contenido…</p>
            ) : (
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                spellCheck={false}
                className="min-h-0 flex-1 resize-none bg-surface-elevated p-4 font-mono text-xs leading-relaxed text-ink outline-none dark:bg-surface-elevated-dark dark:text-ink-dark"
              />
            )}
          </div>

          <div className="flex min-h-0 flex-col">
            <div className="border-b border-border bg-surface px-4 py-1.5 text-xs font-medium text-ink-muted dark:border-border-dark dark:bg-surface-dark dark:text-ink-muted-dark">
              Vista previa de lectura
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4 text-xs leading-relaxed text-ink space-y-2 dark:text-ink-dark">
              {content.split("\n").map((line, idx) => {
                if (line.startsWith("# ")) {
                  return <h3 key={idx} className="text-base font-bold border-b border-border pb-1 dark:border-border-dark">{line.slice(2)}</h3>;
                }
                if (line.startsWith("## ")) {
                  return <h4 key={idx} className="pt-2 text-sm font-semibold text-primary dark:text-primary-dark">{line.slice(3)}</h4>;
                }
                if (line.startsWith("### ")) {
                  return <h5 key={idx} className="pt-1 text-xs font-semibold">{line.slice(4)}</h5>;
                }
                if (line.startsWith("- ") || line.startsWith("* ")) {
                  return <p key={idx} className="pl-3">• {line.slice(2)}</p>;
                }
                if (!line.trim()) return <div key={idx} className="h-1" />;
                return <p key={idx}>{line}</p>;
              })}
            </div>
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3 dark:border-border-dark">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            {(["pdf", "docx", "obsidian", "notion"] as const).map((fmt) => (
              <label key={fmt} className="flex cursor-pointer items-center gap-1.5 font-medium text-ink dark:text-ink-dark">
                <input
                  type="checkbox"
                  checked={formats.includes(fmt)}
                  onChange={() => toggleFmt(fmt)}
                  className="h-4 w-4 accent-primary"
                />
                {fmt.toUpperCase()}
              </label>
            ))}
            {error ? <span className="text-danger">{error}</span> : null}
            {exported.length > 0 ? (
              <span className="inline-flex items-center gap-1.5 text-success">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Exportado ({exported.length})
                <button
                  type="button"
                  onClick={() => void openLocalFile(exported[0])}
                  className="inline-flex items-center gap-1 underline"
                >
                  Abrir <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </button>
              </span>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => void handleSaveAndExport()}
            disabled={saving || loading}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-45 dark:bg-primary-dark"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            {saving ? "Exportando…" : "Guardar y re-exportar"}
          </button>
        </footer>
      </div>
    </div>
  );
}
