import { useCallback, useEffect, useRef, useState } from "react";
import { cancelPipeline, runPipeline, subscribePipelineEvents } from "@/services/engine.api";
import type {
  PipelineErrorPayload,
  PipelineResultData,
  PipelineRowState,
  PipelineRunConfig,
} from "@/types/pipeline.types";

export type RunStatus = "idle" | "running" | "done" | "error";

export function usePipelineRun() {
  const [status, setStatus] = useState<RunStatus>("idle");
  const [rows, setRows] = useState<PipelineRowState[]>([]);
  const [description, setDescription] = useState<string>("Preparando...");
  const [completed, setCompleted] = useState<number>(0);
  const [total, setTotal] = useState<number>(1);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [result, setResult] = useState<PipelineResultData | null>(null);
  const [error, setError] = useState<PipelineErrorPayload | null>(null);
  const totalRef = useRef<number>(1);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    void subscribePipelineEvents({
      onEvent: (ev) => {
        if (ev.event === "row") {
          setRows((prev) => {
            const idx = prev.findIndex((r) => r.key === ev.key);
            const nextRow: PipelineRowState = {
              key: ev.key,
              label: ev.label,
              status: ev.status,
              detail: ev.detail,
            };
            if (idx === -1) return [...prev, nextRow];
            const copy = [...prev];
            copy[idx] = nextRow;
            return copy;
          });
        } else {
          const nextTotal = Math.max(1, ev.total);
          totalRef.current = nextTotal;
          setDescription(ev.description);
          setCompleted(ev.completed);
          setTotal(nextTotal);
        }
      },
      onDone: (res) => {
        setResult(res);
        setStatus("done");
        setCompleted((prev) => Math.max(prev, totalRef.current));
        setDescription("Terminado");
      },
      onError: (err) => {
        setError(err);
        setStatus("error");
      },
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      unlisten?.();
    };
  }, []);

  useEffect(() => {
    if (status !== "running") return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [status]);

  const start = useCallback(async (config: PipelineRunConfig) => {
    setStatus("running");
    setRows([]);
    setDescription("Iniciando motor...");
    setCompleted(0);
    setTotal(1);
    setElapsedSec(0);
    setResult(null);
    setError(null);
    try {
      await runPipeline(config);
    } catch (err) {
      setError({
        code: "LAUNCH_ERROR",
        message: err instanceof Error ? err.message : String(err),
        fix: "Comprueba que tienes al menos una clave API y archivos válidos.",
      });
      setStatus("error");
    }
  }, []);

  const cancel = useCallback(async () => {
    await cancelPipeline();
  }, []);

  const reset = useCallback(() => {
    setStatus("idle");
    setRows([]);
    setDescription("Preparando...");
    setCompleted(0);
    setTotal(1);
    setElapsedSec(0);
    setResult(null);
    setError(null);
  }, []);

  return {
    status,
    rows,
    description,
    completed,
    total,
    elapsedSec,
    result,
    error,
    start,
    cancel,
    reset,
  };
}
