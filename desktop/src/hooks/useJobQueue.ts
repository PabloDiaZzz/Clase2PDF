import { useCallback, useState } from "react";
import type { PipelineRunConfig, QueuedJob } from "@/types/pipeline.types";

export function useJobQueue() {
  const [jobs, setJobs] = useState<QueuedJob[]>([]);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [queueRunning, setQueueRunning] = useState(false);

  const enqueue = useCallback((label: string, config: PipelineRunConfig) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setJobs((prev) => [...prev, { id, label, config, status: "pending" }]);
  }, []);

  const removeJob = useCallback((id: string) => {
    setJobs((prev) => prev.filter((j) => j.id !== id));
  }, []);

  const clearFinished = useCallback(() => {
    setJobs((prev) => prev.filter((j) => j.status === "pending" || j.status === "running"));
  }, []);

  const markRunning = useCallback((id: string) => {
    setActiveJobId(id);
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, status: "running" } : j)));
  }, []);

  const markDone = useCallback((id: string) => {
    setActiveJobId(null);
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, status: "done" } : j)));
  }, []);

  const markError = useCallback((id: string, error: string) => {
    setActiveJobId(null);
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, status: "error", error } : j)));
  }, []);

  const nextPending = jobs.find((j) => j.status === "pending") ?? null;

  return {
    jobs,
    activeJobId,
    queueRunning,
    setQueueRunning,
    nextPending,
    enqueue,
    removeJob,
    clearFinished,
    markRunning,
    markDone,
    markError,
  };
}
