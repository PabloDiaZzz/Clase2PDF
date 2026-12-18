import { z } from "zod";

export type OutputMode = "apuntes" | "transcripcion";
export type FileKind = "audio" | "doc" | "base_notes";
export type AppView = "studio" | "progress" | "history" | "keys" | "logs";
export type ExportFormat = "pdf" | "docx" | "obsidian" | "notion";
export type QualityPreset = "fast" | "balanced" | "max" | "custom";

export interface AudioEstimate {
  totalDurationSec: number;
  estimatedChunks: number;
  estimatedMinutes: number;
  durations?: Record<string, number>;
}

export interface ErrorLogPayload {
  exists: boolean;
  path: string;
  content: string;
  updatedAtMs: number | null;
}

export interface ApiKeyEntry {
  slot: number;
  masked: string;
}

export interface ApiTestResult {
  slot: number;
  masked: string;
  ok: boolean;
  error: string;
}

export interface DroppedFile {
  path: string;
  name: string;
  kind: FileKind;
  sizeBytes?: number;
}

export interface PipelineRunConfig {
  folder: string | null;
  mode: OutputMode;
  outputDir: string | null;
  audios: string[];
  docs: string[];
  baseNotes: string[];
  keepMd: boolean;
  model: string | null;
  maxWorkers: number;
  chunkMinutes: number;
  noDecisions: boolean;
  triageThreshold: number;
  noCleanup: boolean;
  forceRetranscribe: boolean;
  formats: ExportFormat[];
  trimSilence: boolean;
  qualityJudge: boolean;
  disambiguateTerms: boolean;
  filterFiller: boolean;
  extractNotices: boolean;
  extraInstructions: string | null;
}

export const PipelineRowEventSchema = z.object({
  event: z.literal("row"),
  key: z.string(),
  label: z.string(),
  status: z.string(),
  detail: z.string(),
});

export const PipelineProgressEventSchema = z.object({
  event: z.literal("progress"),
  description: z.string(),
  completed: z.number(),
  total: z.number(),
});

export const PipelineNdjsonEventSchema = z.discriminatedUnion("event", [
  PipelineRowEventSchema,
  PipelineProgressEventSchema,
]);

export type PipelineRowEvent = z.infer<typeof PipelineRowEventSchema>;
export type PipelineProgressEvent = z.infer<typeof PipelineProgressEventSchema>;
export type PipelineNdjsonEvent = z.infer<typeof PipelineNdjsonEventSchema>;

export interface PipelineResultData {
  pdf: string;
  pdfs: string[];
  outputs?: string[];
  markdowns?: string[];
  output_dir: string;
  mode: OutputMode;
  size_bytes: number;
  audios: number;
  audio_duration_sec: number;
  chunks: number;
  elapsed_sec: number;
  telemetry?: Record<string, unknown>;
}

export interface HistoryEntry {
  id: string;
  createdAtMs: number;
  title: string;
  mode: OutputMode;
  outputDir: string;
  outputs: string[];
  markdowns: string[];
  audioCount: number;
  audioDurationSec: number;
  elapsedSec: number;
}

export interface QueuedJob {
  id: string;
  label: string;
  config: PipelineRunConfig;
  status: "pending" | "running" | "done" | "error";
  error?: string;
}

export interface PipelineErrorPayload {
  code: string;
  message: string;
  fix: string;
}

export interface PipelineRowState {
  key: string;
  label: string;
  status: string;
  detail: string;
}

export const AVAILABLE_MODELS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "", label: "Automático (cadena recomendada)" },
  { value: "gemini-helium", label: "Gemini Helium" },
  { value: "gemini-4-hydrogen", label: "Gemini 4 Hydrogen" },
  { value: "gemini-3.8-flash", label: "Gemini 3.8 Flash" },
  { value: "gemini-3.6-flash", label: "Gemini 3.6 Flash" },
  { value: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash Lite" },
];
