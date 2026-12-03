import {
  Activity,
  BarChart3,
  BookOpen,
  Check,
  FileWarning,
  FolderOpen,
  History,
  KeyRound,
  Moon,
  RefreshCw,
  Sun,
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import type { AppView } from "@/types/pipeline.types";

interface NavRailProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  isRunning: boolean;
  keyCount: number;
  historyCount: number;
  hasErrorLog: boolean;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  checkingUpdate: boolean;
  updateCheckMessage: string | null;
  onCheckUpdate: () => void;
  onSendTelemetry: () => Promise<void>;
}

export function NavRail({
  activeView,
  onSelectView,
  isRunning,
  keyCount,
  historyCount,
  hasErrorLog,
  theme,
  onToggleTheme,
  checkingUpdate,
  updateCheckMessage,
  onCheckUpdate,
  onSendTelemetry,
}: NavRailProps) {
  const [sendingStats, setSendingStats] = useState(false);
  const [statsFeedback, setStatsFeedback] = useState<"ok" | "err" | null>(null);

  const handleSendStats = async () => {
    if (sendingStats) return;
    setSendingStats(true);
    setStatsFeedback(null);
    try {
      await onSendTelemetry();
      setStatsFeedback("ok");
      window.setTimeout(() => setStatsFeedback(null), 3500);
    } catch {
      setStatsFeedback("err");
      window.setTimeout(() => setStatsFeedback(null), 3500);
    } finally {
      setSendingStats(false);
    }
  };
  const navItems: Array<{
    id: AppView;
    label: string;
    icon: typeof FolderOpen;
    badge?: string;
    pulse?: boolean;
    alert?: boolean;
  }> = [
    { id: "studio", label: "Estudio", icon: FolderOpen },
    { id: "progress", label: "Progreso", icon: Activity, pulse: isRunning },
    { id: "history", label: "Historial", icon: History, badge: historyCount > 0 ? String(historyCount) : undefined },
    { id: "keys", label: "Claves API", icon: KeyRound, badge: String(keyCount) },
    { id: "logs", label: "Registro", icon: FileWarning, alert: hasErrorLog },
  ];

  return (
    <aside className="flex w-16 shrink-0 flex-col justify-between border-r border-border bg-surface-elevated p-2.5 md:w-52 md:p-4 dark:border-border-dark dark:bg-surface-elevated-dark">
      <div>
        <div className="mb-6 flex items-center gap-2.5 px-1.5 py-1">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-white dark:bg-primary-dark">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="hidden min-w-0 md:block">
            <p className="truncate text-sm font-bold tracking-tight text-ink dark:text-ink-dark">Clase2PDF</p>
            <p className="truncate text-xs text-ink-muted dark:text-ink-muted-dark">Mesa de estudio</p>
          </div>
        </div>

        <nav className="flex flex-col gap-1" aria-label="Navegación principal">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={cn(
                  "flex items-center justify-between rounded-md px-2.5 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary/10 text-primary dark:bg-primary-dark/15 dark:text-primary-dark"
                    : "text-ink-muted hover:bg-surface hover:text-ink dark:text-ink-muted-dark dark:hover:bg-surface-dark dark:hover:text-ink-dark",
                )}
                aria-current={active ? "page" : undefined}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="hidden md:inline">{item.label}</span>
                </span>
                {item.pulse ? (
                  <span
                    className="hidden h-2 w-2 rounded-full bg-primary animate-pulse md:inline-block dark:bg-primary-dark"
                    aria-label="En curso"
                  />
                ) : item.alert ? (
                  <span
                    className="hidden h-2 w-2 rounded-full bg-danger md:inline-block"
                    aria-label="Hay errores registrados"
                  />
                ) : item.badge !== undefined ? (
                  <span className="hidden rounded-sm bg-surface px-1.5 py-0.5 font-mono text-xs tabular-nums text-ink-muted md:inline-block dark:bg-surface-dark dark:text-ink-muted-dark">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="flex flex-col gap-1.5 border-t border-border pt-3 dark:border-border-dark">
        <button
          type="button"
          onClick={onCheckUpdate}
          disabled={checkingUpdate}
          className="flex items-center justify-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-ink-muted transition-colors hover:bg-surface hover:text-ink disabled:opacity-60 md:justify-start dark:text-ink-muted-dark dark:hover:bg-surface-dark dark:hover:text-ink-dark"
          title="Comprobar si hay una nueva versión disponible"
          aria-label="Comprobar actualizaciones"
        >
          <RefreshCw className={cn("h-4 w-4 shrink-0", checkingUpdate && "animate-spin")} aria-hidden="true" />
          <span className="hidden truncate md:inline">
            {updateCheckMessage || (checkingUpdate ? "Comprobando…" : "Buscar actualizaciones")}
          </span>
        </button>

        <button
          type="button"
          onClick={() => void handleSendStats()}
          disabled={sendingStats}
          className="flex items-center justify-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-ink-muted transition-colors hover:bg-surface hover:text-ink disabled:opacity-60 md:justify-start dark:text-ink-muted-dark dark:hover:bg-surface-dark dark:hover:text-ink-dark"
          title="Enviar estadísticas y log anónimo de esta sesión"
          aria-label="Enviar estadísticas anónimas"
        >
          {statsFeedback === "ok" ? (
            <Check className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
          ) : (
            <BarChart3 className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span className={cn("hidden truncate md:inline", statsFeedback === "err" && "text-danger")}>
            {sendingStats
              ? "Enviando…"
              : statsFeedback === "ok"
                ? "Enviado ✓"
                : statsFeedback === "err"
                  ? "Error al enviar"
                  : "Enviar estadísticas"}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="flex items-center justify-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-ink-muted transition-colors hover:bg-surface hover:text-ink md:justify-start dark:text-ink-muted-dark dark:hover:bg-surface-dark dark:hover:text-ink-dark"
          aria-label={theme === "dark" ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
        >
          {theme === "dark" ? (
            <Sun className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <Moon className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span className="hidden md:inline">{theme === "dark" ? "Tema claro" : "Tema oscuro"}</span>
        </button>
        <p className="hidden px-2.5 font-mono text-xs text-ink-muted md:block dark:text-ink-muted-dark">v2.3.0</p>
      </div>
    </aside>
  );
}
