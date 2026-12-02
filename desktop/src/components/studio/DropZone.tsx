import { FilePlus2, FolderOpen, LayoutGrid, List, Trash2, UploadCloud } from "lucide-react";
import { cn } from "@/lib/cn";

export type StudioLayoutMode = "nodes" | "list";

interface DropZoneProps {
  hasFiles: boolean;
  folder: string | null;
  scanning: boolean;
  layoutMode: StudioLayoutMode;
  onChangeLayout: (mode: StudioLayoutMode) => void;
  onChooseFolder: () => void;
  onChooseFiles: () => void;
  onClearAll: () => void;
}

export function DropZone({
  hasFiles,
  folder,
  scanning,
  layoutMode,
  onChangeLayout,
  onChooseFolder,
  onChooseFiles,
  onClearAll,
}: DropZoneProps) {
  if (hasFiles) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface-elevated px-4 py-2.5 dark:border-border-dark dark:bg-surface-elevated-dark">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-ink-muted dark:text-ink-muted-dark">Carpeta o lote activo</p>
          <p className="truncate font-mono text-xs text-ink dark:text-ink-dark">
            {folder ?? "Archivos seleccionados manualmente"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="grid grid-cols-2 rounded-md border border-border bg-surface p-0.5 dark:border-border-dark dark:bg-surface-dark">
            <button
              type="button"
              onClick={() => onChangeLayout("nodes")}
              className={cn(
                "inline-flex items-center gap-1 rounded-sm px-2 py-1 text-xs font-medium transition-colors",
                layoutMode === "nodes"
                  ? "bg-surface-elevated text-primary shadow-xs dark:bg-surface-elevated-dark dark:text-primary-dark"
                  : "text-ink-muted hover:text-ink dark:text-ink-muted-dark dark:hover:text-ink-dark",
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              Grupos
            </button>
            <button
              type="button"
              onClick={() => onChangeLayout("list")}
              className={cn(
                "inline-flex items-center gap-1 rounded-sm px-2 py-1 text-xs font-medium transition-colors",
                layoutMode === "list"
                  ? "bg-surface-elevated text-primary shadow-xs dark:bg-surface-elevated-dark dark:text-primary-dark"
                  : "text-ink-muted hover:text-ink dark:text-ink-muted-dark dark:hover:text-ink-dark",
              )}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              Lista
            </button>
          </div>
          <button
            type="button"
            onClick={onChooseFolder}
            disabled={scanning}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-border/40 disabled:opacity-50 dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
          >
            <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Cambiar carpeta
          </button>
          <button
            type="button"
            onClick={onChooseFiles}
            disabled={scanning}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-border/40 disabled:opacity-50 dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
          >
            <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
            Añadir varios
          </button>
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-danger hover:bg-danger/10"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Vaciar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-border bg-surface-elevated px-6 py-12 text-center dark:border-border-dark dark:bg-surface-elevated-dark">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary dark:bg-primary-dark/15 dark:text-primary-dark">
        <UploadCloud className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="text-base font-semibold text-ink dark:text-ink-dark">
        Arrastra aquí la carpeta de clase o tus archivos
      </h2>
      <p className="mt-1 max-w-md text-sm text-ink-muted dark:text-ink-muted-dark">
        Compatible con audios/vídeos MP3, MP4, MKV, MOV, M4A, WAV, OGG y documentos PDF, DOCX, TXT o Markdown.
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={onChooseFolder}
          disabled={scanning}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-primary-hover disabled:opacity-50 dark:bg-primary-dark"
        >
          <FolderOpen className="h-4 w-4" aria-hidden="true" />
          Elegir carpeta
        </button>
        <button
          type="button"
          onClick={onChooseFiles}
          disabled={scanning}
          className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-border/40 disabled:opacity-50 dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
        >
          <FilePlus2 className="h-4 w-4" aria-hidden="true" />
          Añadir archivos
        </button>
      </div>
    </div>
  );
}
