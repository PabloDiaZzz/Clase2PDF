import { Check } from "lucide-react";
import { cn } from "@/lib/cn";

interface StudioStepperProps {
  audioCount: number;
  docCount: number;
  hasKeys: boolean;
  isRunning: boolean;
  onGoToKeys: () => void;
}

export function StudioStepper({
  audioCount,
  docCount,
  hasKeys,
  isRunning,
  onGoToKeys,
}: StudioStepperProps) {
  const step1Done = audioCount > 0;
  const step2Done = step1Done;
  const step3Ready = step1Done && hasKeys && !isRunning;

  const steps = [
    {
      num: 1,
      title: "Archivos",
      detail: step1Done
        ? `${audioCount} ${audioCount === 1 ? "audio" : "audios"}${docCount > 0 ? ` · ${docCount} doc` : ""}`
        : "Sube audios de clase",
      done: step1Done,
      active: !step1Done,
    },
    {
      num: 2,
      title: "Ajustes",
      detail: "Modo y nivel de detalle",
      done: step2Done,
      active: step1Done && !hasKeys,
    },
    {
      num: 3,
      title: "Procesar",
      detail: isRunning
        ? "En curso"
        : !hasKeys
          ? "Falta clave API"
          : step3Ready
            ? "Listo (Ctrl+Enter)"
            : "Esperando audios",
      done: false,
      active: step3Ready,
    },
  ];

  return (
    <nav
      aria-label="Flujo de preparación"
      className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-surface-elevated p-2 dark:border-border-dark dark:bg-surface-elevated-dark"
    >
      {steps.map((step) => (
        <div
          key={step.num}
          className={cn(
            "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 transition-colors",
            step.active && "bg-primary/8 dark:bg-primary-dark/12",
          )}
        >
          <span
            className={cn(
              "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums",
              step.done
                ? "bg-success text-white"
                : step.active
                  ? "bg-primary text-white dark:bg-primary-dark"
                  : "border border-border bg-surface text-ink-muted dark:border-border-dark dark:bg-surface-dark dark:text-ink-muted-dark",
            )}
          >
            {step.done ? <Check className="h-3 w-3" aria-hidden="true" /> : step.num}
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-ink dark:text-ink-dark">{step.title}</p>
            {step.num === 3 && !hasKeys ? (
              <button
                type="button"
                onClick={onGoToKeys}
                className="truncate text-[11px] font-medium text-warning hover:underline"
              >
                {step.detail}
              </button>
            ) : (
              <p className="truncate text-[11px] text-ink-muted dark:text-ink-muted-dark">{step.detail}</p>
            )}
          </div>
        </div>
      ))}
    </nav>
  );
}
