import {
  AlertTriangle,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  FileAudio,
  FileText,
  GripVertical,
  NotebookPen,
  Plus,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { InfoTip } from "@/components/ui/InfoTip";
import { cn } from "@/lib/cn";
import { formatBytes, formatDuration } from "@/lib/format";
import type { DroppedFile, FileKind } from "@/types/pipeline.types";

interface FileGroupCanvasProps {
  audios: DroppedFile[];
  baseNotes: DroppedFile[];
  docs: DroppedFile[];
  audioDurations?: Record<string, number>;
  onAddByKind: (kind: FileKind) => void;
  onRemove: (path: string) => void;
  onMoveMany: (paths: string[], targetKind: "base_notes" | "doc") => void;
  onMoveAudio?: (path: string, direction: "up" | "down") => void;
  onReorderAudio?: (fromPath: string, toPath: string) => void;
}

interface MarqueeBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function FileGroupCanvas({
  audios,
  baseNotes,
  docs,
  audioDurations,
  onAddByKind,
  onRemove,
  onMoveMany,
  onMoveAudio,
  onReorderAudio,
}: FileGroupCanvasProps) {
  const [selectedPaths, setSelectedPaths] = useState<string[]>([]);
  const [dragPaths, setDragPaths] = useState<string[]>([]);
  const [dropTarget, setDropTarget] = useState<"base_notes" | "doc" | null>(null);
  const [dragAudioPath, setDragAudioPath] = useState<string | null>(null);
  const [dragOverAudioPath, setDragOverAudioPath] = useState<string | null>(null);
  const [marquee, setMarquee] = useState<MarqueeBox | null>(null);

  const canvasRef = useRef<HTMLDivElement>(null);
  const boxStartRef = useRef<{ x: number; y: number } | null>(null);
  const selectedSet = new Set(selectedPaths);

  useEffect(() => {
    const validDocs = new Set([...baseNotes, ...docs].map((f) => f.path));
    setSelectedPaths((prev) => prev.filter((p) => validDocs.has(p)));
  }, [baseNotes, docs]);

  useEffect(() => {
    const handleMouseMove = (ev: MouseEvent) => {
      const start = boxStartRef.current;
      if (!start) return;
      setMarquee({
        left: Math.min(start.x, ev.clientX),
        top: Math.min(start.y, ev.clientY),
        width: Math.abs(ev.clientX - start.x),
        height: Math.abs(ev.clientY - start.y),
      });
    };

    const handleMouseUp = () => {
      if (!boxStartRef.current) return;
      boxStartRef.current = null;
      setMarquee((current) => {
        if (current && current.width > 6 && current.height > 6 && canvasRef.current) {
          const right = current.left + current.width;
          const bottom = current.top + current.height;
          const hits: string[] = [];
          canvasRef.current.querySelectorAll<HTMLElement>("[data-doc-path]").forEach((el) => {
            const r = el.getBoundingClientRect();
            const overlaps = !(r.right < current.left || r.left > right || r.bottom < current.top || r.top > bottom);
            if (overlaps && el.dataset.docPath) {
              hits.push(el.dataset.docPath);
            }
          });
          if (hits.length > 0) {
            setSelectedPaths((prev) => Array.from(new Set([...prev, ...hits])));
          }
        }
        return null;
      });
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);

  const handleToggleSelected = () => {
    if (selectedPaths.length === 0) return;
    const baseSet = new Set(baseNotes.map((f) => f.path));
    const toDocs = selectedPaths.filter((p) => baseSet.has(p));
    const toBase = selectedPaths.filter((p) => !baseSet.has(p));
    if (toDocs.length > 0) onMoveMany(toDocs, "doc");
    if (toBase.length > 0) onMoveMany(toBase, "base_notes");
  };

  const groups: Array<{
    kind: FileKind;
    title: string;
    emptyHint: string;
    tipWhat: string;
    tipWhen: string;
    addLabel: string;
    items: DroppedFile[];
    icon: typeof FileAudio;
    accentClass: string;
    dotClass: string;
    droppable: boolean;
  }> = [
    {
      kind: "audio",
      title: "Audios de clase",
      emptyHint: "Añade al menos un audio o vídeo (.mp3, .mp4, .m4a, .wav…).",
      tipWhat: "Grabaciones que ffmpeg limpia y transcribe bloque a bloque.",
      tipWhen: "Incluye todos los audios de la sesión en orden.",
      addLabel: "Añadir audios",
      items: audios,
      icon: FileAudio,
      accentClass: "border-primary/35 bg-primary/[0.03] dark:border-primary-dark/35 dark:bg-primary-dark/[0.05]",
      dotClass: "bg-primary dark:bg-primary-dark",
      droppable: false,
    },
    {
      kind: "base_notes",
      title: "Apuntes base",
      emptyHint: "Arrastra aquí apuntes previos desde Guías o pulsa Añadir apuntes.",
      tipWhat: "Apuntes previos que sirven de esqueleto para ampliarlos con la clase.",
      tipWhen: "Úsalo cuando ya tengas apuntes y quieras completarlos o corregirlos.",
      addLabel: "Añadir apuntes",
      items: baseNotes,
      icon: NotebookPen,
      accentClass: "border-success/40 bg-success/[0.04]",
      dotClass: "bg-success",
      droppable: true,
    },
    {
      kind: "doc",
      title: "Guías y temarios",
      emptyHint: "Arrastra aquí diapositivas o temarios de apoyo desde Apuntes base.",
      tipWhat: "Diapositivas, boletines o temarios usados para vocabulario y estructura.",
      tipWhen: "Déjalo como guía cuando sea material del profesor y no apuntes propios.",
      addLabel: "Añadir guías",
      items: docs,
      icon: FileText,
      accentClass: "border-warning/40 bg-warning/[0.04]",
      dotClass: "bg-warning",
      droppable: true,
    },
  ];

  const missingAudio = audios.length === 0 && (baseNotes.length > 0 || docs.length > 0);

  return (
    <div className="flex flex-col gap-3">
      {missingAudio ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-xs font-medium text-warning"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Falta al menos un audio de clase para poder procesar este lote.</span>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted dark:text-ink-muted-dark">
        <span>
          {selectedPaths.length > 0
            ? `${selectedPaths.length} ${selectedPaths.length === 1 ? "documento seleccionado" : "documentos seleccionados"} — arrastra cualquiera al otro grupo`
            : "Ctrl+clic o arrastra un recuadro para seleccionar varios documentos y moverlos entre grupos"}
        </span>
        {selectedPaths.length > 0 ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleSelected}
              className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2.5 py-1 font-medium text-primary hover:bg-primary/15 dark:bg-primary-dark/15 dark:text-primary-dark"
            >
              <ArrowLeftRight className="h-3 w-3" aria-hidden="true" />
              Mover selección
            </button>
            <button
              type="button"
              onClick={() => setSelectedPaths([])}
              className="text-xs hover:text-ink dark:hover:text-ink-dark"
            >
              Deseleccionar
            </button>
          </div>
        ) : null}
      </div>

      <div
        ref={canvasRef}
        onMouseDown={(ev) => {
          if ((ev.target as HTMLElement).closest("[data-doc-path], button")) return;
          boxStartRef.current = { x: ev.clientX, y: ev.clientY };
          if (!ev.ctrlKey && !ev.metaKey) setSelectedPaths([]);
        }}
        className="relative flex flex-col gap-3.5 rounded-lg border border-border bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:18px_18px] p-3.5 select-none dark:border-border-dark dark:bg-[radial-gradient(#263140_1px,transparent_1px)]"
      >
        {marquee ? (
          <div
            className="pointer-events-none fixed z-50 border border-primary bg-primary/12 dark:border-primary-dark dark:bg-primary-dark/15"
            style={{
              left: marquee.left,
              top: marquee.top,
              width: marquee.width,
              height: marquee.height,
            }}
          />
        ) : null}

        {groups.map((grp) => {
          const Icon = grp.icon;
          const isDropHot = grp.droppable && dropTarget === grp.kind;
          return (
            <section
              key={grp.kind}
              onDragOver={
                grp.droppable
                  ? (ev) => {
                      if (dragPaths.length === 0) return;
                      ev.preventDefault();
                      setDropTarget(grp.kind as "base_notes" | "doc");
                    }
                  : undefined
              }
              onDragLeave={
                grp.droppable
                  ? () => {
                      setDropTarget((cur) => (cur === grp.kind ? null : cur));
                    }
                  : undefined
              }
              onDrop={
                grp.droppable
                  ? (ev) => {
                      ev.preventDefault();
                      setDropTarget(null);
                      if (dragPaths.length > 0) {
                        onMoveMany(dragPaths, grp.kind as "base_notes" | "doc");
                        setDragPaths([]);
                      }
                    }
                  : undefined
              }
              className={cn(
                "rounded-lg border p-3 transition-shadow",
                grp.accentClass,
                isDropHot && "ring-2 ring-primary dark:ring-primary-dark",
              )}
            >
              <header className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={cn("h-2.5 w-2.5 rounded-full", grp.dotClass)} aria-hidden="true" />
                  <Icon className="h-4 w-4 text-ink dark:text-ink-dark" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-ink dark:text-ink-dark">{grp.title}</h3>
                  <InfoTip label={grp.title} align="left" what={grp.tipWhat} when={grp.tipWhen} />
                  <span className="rounded-sm border border-border bg-surface-elevated px-1.5 py-0.5 font-mono text-xs tabular-nums text-ink-muted dark:border-border-dark dark:bg-surface-elevated-dark dark:text-ink-muted-dark">
                    {grp.items.length}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onAddByKind(grp.kind)}
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-elevated px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:border-primary hover:text-primary dark:border-border-dark dark:bg-surface-elevated-dark dark:text-ink-dark dark:hover:text-primary-dark"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  {grp.addLabel}
                </button>
              </header>

              {grp.items.length === 0 ? (
                <p className="rounded-md border border-dashed border-border bg-surface-elevated/70 px-3 py-2 text-xs text-ink-muted dark:border-border-dark dark:bg-surface-elevated-dark/60 dark:text-ink-muted-dark">
                  {grp.emptyHint}
                </p>
              ) : (
                <div className="grid max-h-40 grid-cols-1 gap-1.5 overflow-y-auto pr-0.5 sm:grid-cols-2">
                  {grp.items.map((item, idx) => {
                    const isDoc = item.kind !== "audio";
                    const canDragAudio = !isDoc && Boolean(onReorderAudio) && grp.items.length > 1;
                    const isSelected = isDoc && selectedSet.has(item.path);
                    const isAudioDropHot = !isDoc && dragAudioPath && dragAudioPath !== item.path && dragOverAudioPath === item.path;
                    const durSec = !isDoc ? audioDurations?.[item.path] : undefined;
                    return (
                      <div
                        key={item.path}
                        data-doc-path={isDoc ? item.path : undefined}
                        draggable={isDoc || canDragAudio}
                        onClick={
                          isDoc
                            ? (ev) => {
                                ev.stopPropagation();
                                if (ev.ctrlKey || ev.metaKey) {
                                  setSelectedPaths((prev) =>
                                    prev.includes(item.path)
                                      ? prev.filter((p) => p !== item.path)
                                      : [...prev, item.path],
                                  );
                                } else {
                                  setSelectedPaths([item.path]);
                                }
                              }
                            : undefined
                        }
                        onDragStart={
                          isDoc
                            ? (ev) => {
                                const batch = selectedSet.has(item.path) ? selectedPaths : [item.path];
                                if (!selectedSet.has(item.path)) {
                                  setSelectedPaths([item.path]);
                                }
                                setDragPaths(batch);
                                ev.dataTransfer.effectAllowed = "move";
                                ev.dataTransfer.setData("text/plain", item.path);
                              }
                            : canDragAudio
                              ? (ev) => {
                                  setDragAudioPath(item.path);
                                  ev.dataTransfer.effectAllowed = "move";
                                  ev.dataTransfer.setData("text/plain", item.path);
                                }
                              : undefined
                        }
                        onDragOver={
                          canDragAudio
                            ? (ev) => {
                                if (!dragAudioPath || dragAudioPath === item.path) return;
                                ev.preventDefault();
                                setDragOverAudioPath(item.path);
                              }
                            : undefined
                        }
                        onDragLeave={
                          canDragAudio
                            ? () => {
                                setDragOverAudioPath((cur) => (cur === item.path ? null : cur));
                              }
                            : undefined
                        }
                        onDrop={
                          canDragAudio
                            ? (ev) => {
                                ev.preventDefault();
                                if (dragAudioPath && dragAudioPath !== item.path) {
                                  onReorderAudio?.(dragAudioPath, item.path);
                                }
                                setDragAudioPath(null);
                                setDragOverAudioPath(null);
                              }
                            : undefined
                        }
                        onDragEnd={
                          isDoc
                            ? () => {
                                setDragPaths([]);
                                setDropTarget(null);
                              }
                            : canDragAudio
                              ? () => {
                                  setDragAudioPath(null);
                                  setDragOverAudioPath(null);
                                }
                              : undefined
                        }
                        title={item.path}
                        className={cn(
                          "flex items-center justify-between gap-2 rounded-md border border-border bg-surface-elevated px-2.5 py-1.5 text-xs dark:border-border-dark dark:bg-surface-elevated-dark",
                          (isDoc || canDragAudio) && "cursor-grab active:cursor-grabbing",
                          isSelected &&
                            "border-primary bg-primary/10 dark:border-primary-dark dark:bg-primary-dark/15",
                          isAudioDropHot && "ring-2 ring-primary dark:ring-primary-dark",
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-1.5">
                          {isDoc || canDragAudio ? (
                            <GripVertical
                              className="h-3.5 w-3.5 shrink-0 text-ink-muted/70 dark:text-ink-muted-dark/70"
                              aria-hidden="true"
                            />
                          ) : null}
                          <span className="truncate font-medium text-ink dark:text-ink-dark">{item.name}</span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {durSec && durSec > 0 ? (
                            <span className="rounded-sm bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-primary dark:bg-primary-dark/15 dark:text-primary-dark">
                              {formatDuration(durSec)}
                            </span>
                          ) : null}
                          {item.sizeBytes !== undefined ? (
                            <span className="font-mono text-[11px] tabular-nums text-ink-muted dark:text-ink-muted-dark">
                              {formatBytes(item.sizeBytes)}
                            </span>
                          ) : null}
                          {!isDoc && onMoveAudio && grp.items.length > 1 ? (
                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  onMoveAudio(item.path, "up");
                                }}
                                className="rounded-sm p-0.5 text-ink-muted hover:bg-surface hover:text-ink disabled:opacity-30 dark:text-ink-muted-dark dark:hover:bg-surface-dark dark:hover:text-ink-dark"
                                aria-label={`Subir ${item.name}`}
                                title="Subir en el orden"
                              >
                                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === grp.items.length - 1}
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  onMoveAudio(item.path, "down");
                                }}
                                className="rounded-sm p-0.5 text-ink-muted hover:bg-surface hover:text-ink disabled:opacity-30 dark:text-ink-muted-dark dark:hover:bg-surface-dark dark:hover:text-ink-dark"
                                aria-label={`Bajar ${item.name}`}
                                title="Bajar en el orden"
                              >
                                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          ) : null}
                          <button
                            type="button"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              onRemove(item.path);
                            }}
                            className="rounded-sm p-0.5 text-ink-muted hover:bg-danger/10 hover:text-danger dark:text-ink-muted-dark"
                            aria-label={`Quitar ${item.name}`}
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
