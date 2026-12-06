import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MarkdownEditorModal } from "@/components/editor/MarkdownEditorModal";
import { HistoryView } from "@/components/history/HistoryView";
import { ApiKeysView } from "@/components/keys/ApiKeysView";
import { NavRail } from "@/components/layout/NavRail";
import { UpdateBanner } from "@/components/layout/UpdateBanner";
import { ErrorLogView } from "@/components/logs/ErrorLogView";
import { DocumentPreviewModal } from "@/components/preview/DocumentPreviewModal";
import { RunProgressView } from "@/components/progress/RunProgressView";
import { ActionFooter } from "@/components/studio/ActionFooter";
import { ConfigInspector, type StudioOptions } from "@/components/studio/ConfigInspector";
import { DropOverlay } from "@/components/studio/DropOverlay";
import { DropZone, type StudioLayoutMode } from "@/components/studio/DropZone";
import { FileGroupCanvas } from "@/components/studio/FileGroupCanvas";
import { FileTableView } from "@/components/studio/FileTableView";
import { QueuePanel } from "@/components/studio/QueuePanel";
import { StudioStepper } from "@/components/studio/StudioStepper";
import { ToastStack } from "@/components/ui/ToastStack";
import { useApiKeys } from "@/hooks/useApiKeys";
import { useAudioEstimate } from "@/hooks/useAudioEstimate";
import { useErrorLog } from "@/hooks/useErrorLog";
import { useHistory } from "@/hooks/useHistory";
import { useJobQueue } from "@/hooks/useJobQueue";
import { usePipelineRun } from "@/hooks/usePipelineRun";
import { useTheme } from "@/hooks/useTheme";
import { useToast } from "@/hooks/useToast";
import { useUpdater } from "@/hooks/useUpdater";
import { useWorkspaceFiles } from "@/hooks/useWorkspaceFiles";
import { basename } from "@/lib/format";
import { readErrorLog, readSessionLog } from "@/services/engine.api";
import { isEnvironmentError, sendAnonymousTelemetry } from "@/services/telemetry.api";
import type { AppView, PipelineRunConfig } from "@/types/pipeline.types";
import pkgJson from "../package.json";

const DEFAULT_OPTIONS: StudioOptions = {
  mode: "apuntes",
  outputDir: null,
  keepMd: false,
  formats: ["pdf"],
  trimSilence: true,
  qualityJudge: true,
  disambiguateTerms: true,
  filterFiller: true,
  extractNotices: true,
  useExtraInstructions: false,
  extraInstructions: "",
  model: "",
  maxWorkers: 3,
  chunkMinutes: 30,
  noDecisions: false,
  triageThreshold: 0.45,
  noCleanup: false,
  forceRetranscribe: false,
};

export function App() {
  const { theme, toggleTheme } = useTheme();
  const { toasts, push: pushToast, dismiss: dismissToast } = useToast();
  const apiKeys = useApiKeys();
  const workspace = useWorkspaceFiles((msg, tone) => pushToast(msg, tone ?? "info"));
  const pipeline = usePipelineRun();
  const updater = useUpdater();
  const history = useHistory();
  const queue = useJobQueue();

  const [activeView, setActiveView] = useState<AppView>("studio");
  const [studioLayout, setStudioLayout] = useState<StudioLayoutMode>("nodes");
  const [options, setOptions] = useState<StudioOptions>(DEFAULT_OPTIONS);
  const [estimatedTotalSec, setEstimatedTotalSec] = useState<number | undefined>(undefined);
  const [editorState, setEditorState] = useState<{
    open: boolean;
    mdPaths: string[];
    outputDir: string;
  }>({ open: false, mdPaths: [], outputDir: "" });
  const [previewState, setPreviewState] = useState<{
    open: boolean;
    paths: string[];
  }>({ open: false, paths: [] });

  const errorLog = useErrorLog(activeView === "logs");
  const audioPaths = useMemo(() => workspace.audios.map((a) => a.path), [workspace.audios]);
  const audioEstimate = useAudioEstimate(
    audioPaths,
    options.chunkMinutes,
    apiKeys.keys.length,
  );
  const lastSavedResultRef = useRef<string | null>(null);
  const autoReportedErrorRef = useRef(false);

  const updateOptions = useCallback((patch: Partial<StudioOptions>) => {
    setOptions((prev) => ({ ...prev, ...patch }));
  }, []);

  const buildRunConfig = useCallback((): PipelineRunConfig => {
    return {
      folder: workspace.folder,
      mode: options.mode,
      outputDir: options.outputDir,
      audios: workspace.audios.map((f) => f.path),
      docs: workspace.docs.map((f) => f.path),
      baseNotes: workspace.baseNotes.map((f) => f.path),
      keepMd: options.keepMd,
      model: options.model || null,
      maxWorkers: options.maxWorkers,
      chunkMinutes: options.chunkMinutes,
      noDecisions: options.noDecisions,
      triageThreshold: options.triageThreshold,
      noCleanup: options.noCleanup,
      forceRetranscribe: options.forceRetranscribe,
      formats: options.formats,
      trimSilence: options.trimSilence,
      qualityJudge: options.qualityJudge,
      disambiguateTerms: options.disambiguateTerms,
      filterFiller: options.filterFiller,
      extractNotices: options.extractNotices,
      extraInstructions:
        options.useExtraInstructions && options.extraInstructions.trim()
          ? options.extraInstructions.trim()
          : null,
    };
  }, [options, workspace.audios, workspace.baseNotes, workspace.docs, workspace.folder]);

  const handleStartPipeline = useCallback(() => {
    setEstimatedTotalSec(
      audioEstimate.estimate && audioEstimate.estimate.estimatedMinutes > 0
        ? audioEstimate.estimate.estimatedMinutes * 60
        : undefined,
    );
    setActiveView("progress");
    void pipeline.start(buildRunConfig());
  }, [audioEstimate.estimate, buildRunConfig, pipeline]);

  const handleEnqueue = useCallback(() => {
    const label = workspace.folder
      ? basename(workspace.folder)
      : workspace.audios[0]
        ? basename(workspace.audios[0].path)
        : "Clase";
    queue.enqueue(label, buildRunConfig());
    workspace.clearAll();
    pushToast(`"${label}" añadido a la cola.`, "info");
  }, [buildRunConfig, pushToast, queue, workspace]);

  const handleRunQueue = useCallback(() => {
    const next = queue.nextPending;
    if (!next || pipeline.status === "running") return;
    setEstimatedTotalSec(undefined);
    queue.setQueueRunning(true);
    queue.markRunning(next.id);
    setActiveView("progress");
    void pipeline.start(next.config);
  }, [pipeline, queue]);

  const { addEntry: addHistoryEntry } = history;
  const { refresh: refreshErrorLog } = errorLog;
  const {
    activeJobId,
    queueRunning,
    nextPending,
    markDone: markQueueDone,
    markError: markQueueError,
    markRunning: markQueueRunning,
    setQueueRunning,
  } = queue;
  const { status: pipelineStatus, result: pipelineResult, error: pipelineError, start: startPipeline } = pipeline;

  // Refresh error/session logs, auto-report non-environment errors, and save completed runs to history.
  useEffect(() => {
    if (pipelineStatus === "running" || pipelineStatus === "idle") {
      autoReportedErrorRef.current = false;
    }
    if (pipelineStatus === "error" && !autoReportedErrorRef.current) {
      autoReportedErrorRef.current = true;
      pushToast(pipelineError?.message || "Error al procesar la clase.", "error");
      void (async () => {
        try {
          const [errLog, sessLog] = await Promise.all([readErrorLog(), readSessionLog()]);
          const combined = [
            sessLog.content.trim(),
            errLog.exists && errLog.content.trim() ? `\n--- last_error.log ---\n${errLog.content.trim()}` : "",
          ]
            .filter(Boolean)
            .join("\n");
          const errText = `${pipelineError?.message ?? ""}\n${errLog.content ?? ""}`;
          if (!isEnvironmentError(pipelineError?.code, errText)) {
            await sendAnonymousTelemetry({
              version: pkgJson.version,
              hasError: true,
              summary: {
                status: pipelineStatus,
                errorCode: pipelineError?.code ?? null,
                autoReported: true,
              },
              sessionLog: combined,
            });
          }
        } catch {
          // Best-effort silent auto-report; never block error UI.
        }
      })();
    }
    if (pipelineStatus === "done" || pipelineStatus === "error") {
      void refreshErrorLog();
    }
    if (pipelineStatus === "done" && pipelineResult) {
      const res = pipelineResult;
      const outputs = res.outputs && res.outputs.length > 0 ? res.outputs : res.pdfs;
      const key = `${res.pdf}|${outputs.join(",")}|${res.elapsed_sec}`;
      if (lastSavedResultRef.current !== key) {
        lastSavedResultRef.current = key;
        pushToast("Clase procesada correctamente.", "success");
        const firstOut = outputs[0] ?? res.pdf;
        void addHistoryEntry({
          id: `${Date.now()}`,
          createdAtMs: Date.now(),
          title: basename(firstOut).replace(/\.[^.]+$/, ""),
          mode: res.mode,
          outputDir: res.output_dir,
          outputs,
          markdowns: res.markdowns ?? [],
          audioCount: res.audios,
          audioDurationSec: res.audio_duration_sec,
          elapsedSec: res.elapsed_sec,
        });
      }
    }

    if (!queueRunning || !activeJobId) return;
    if (pipelineStatus === "done") {
      markQueueDone(activeJobId);
    } else if (pipelineStatus === "error") {
      if (pipelineError?.code === "CANCELLED") {
        setQueueRunning(false);
      }
      markQueueError(activeJobId, pipelineError?.message || "Error");
    }
  }, [
    activeJobId,
    addHistoryEntry,
    markQueueDone,
    markQueueError,
    pipelineError,
    pipelineResult,
    pipelineStatus,
    pushToast,
    queueRunning,
    refreshErrorLog,
    setQueueRunning,
  ]);

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter") {
        if (activeView !== "studio" || editorState.open || previewState.open) return;
        ev.preventDefault();
        if (pipelineStatus === "running") {
          pushToast("Ya hay un proceso en ejecución.", "info");
          return;
        }
        if (apiKeys.keys.length === 0) {
          pushToast("Añade una clave API antes de procesar.", "warning");
          setActiveView("keys");
          return;
        }
        if (workspace.audios.length === 0) {
          pushToast("Añade al menos un audio de clase.", "warning");
          return;
        }
        handleStartPipeline();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeView,
    apiKeys.keys.length,
    editorState.open,
    handleStartPipeline,
    pipelineStatus,
    previewState.open,
    pushToast,
    workspace.audios.length,
  ]);

  useEffect(() => {
    if (!queueRunning || activeJobId || pipelineStatus === "running") return;
    if (!nextPending) {
      setQueueRunning(false);
      return;
    }
    markQueueRunning(nextPending.id);
    void startPipeline(nextPending.config);
  }, [activeJobId, markQueueRunning, nextPending, pipelineStatus, queueRunning, setQueueRunning, startPipeline]);

  const handleBackToStudio = useCallback(() => {
    if (pipeline.status !== "running") {
      pipeline.reset();
    }
    setActiveView("studio");
  }, [pipeline]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-surface text-ink dark:bg-surface-dark dark:text-ink-dark">
      <UpdateBanner
        status={updater.status}
        version={updater.version}
        progress={updater.progress}
        error={updater.error}
        onRetry={updater.retry}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <NavRail
          activeView={activeView}
          onSelectView={setActiveView}
          isRunning={pipeline.status === "running"}
          keyCount={apiKeys.keys.length}
          historyCount={history.entries.length}
          hasErrorLog={errorLog.hasContent}
          theme={theme}
          onToggleTheme={toggleTheme}
          checkingUpdate={updater.checking}
          updateCheckMessage={updater.checkMessage}
          onCheckUpdate={() => void updater.checkNow()}
        />

        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {activeView === "studio" ? (
            <>
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
                <div className="flex-1 p-5 lg:min-h-0 lg:overflow-y-auto">
                  <div className="mx-auto flex max-w-3xl flex-col gap-4">
                    <StudioStepper
                      audioCount={workspace.audios.length}
                      docCount={workspace.docs.length + workspace.baseNotes.length}
                      hasKeys={apiKeys.keys.length > 0}
                      isRunning={pipeline.status === "running"}
                      onGoToKeys={() => setActiveView("keys")}
                    />

                    <DropZone
                      hasFiles={workspace.files.length > 0}
                      folder={workspace.folder}
                      scanning={workspace.scanning}
                      layoutMode={studioLayout}
                      onChangeLayout={setStudioLayout}
                      onChooseFolder={() => void workspace.chooseFolder()}
                      onChooseFiles={() => void workspace.chooseFiles()}
                      onClearAll={workspace.clearAll}
                    />

                    <QueuePanel
                      jobs={queue.jobs}
                      queueRunning={queue.queueRunning}
                      isBusy={pipeline.status === "running"}
                      onRunQueue={handleRunQueue}
                      onRemoveJob={queue.removeJob}
                      onClearFinished={queue.clearFinished}
                    />

                    {workspace.scanError ? (
                      <p role="alert" className="rounded-md border border-danger/40 bg-danger/8 px-3.5 py-2 text-sm text-danger">
                        {workspace.scanError}
                      </p>
                    ) : null}

                    {workspace.files.length > 0 ? (
                      studioLayout === "nodes" ? (
                        <FileGroupCanvas
                          audios={workspace.audios}
                          baseNotes={workspace.baseNotes}
                          docs={workspace.docs}
                          audioDurations={audioEstimate.estimate?.durations}
                          onAddByKind={(kind) => void workspace.chooseFilesForKind(kind)}
                          onRemove={workspace.removeFile}
                          onMoveMany={workspace.moveFilesToKind}
                          onMoveAudio={workspace.moveAudio}
                          onReorderAudio={workspace.reorderAudio}
                        />
                      ) : (
                        <FileTableView
                          files={workspace.files}
                          audioDurations={audioEstimate.estimate?.durations}
                          onAddByKind={(kind) => void workspace.chooseFilesForKind(kind)}
                          onToggleDocRole={workspace.toggleDocRole}
                          onRemove={workspace.removeFile}
                          onMoveAudio={workspace.moveAudio}
                        />
                      )
                    ) : null}
                  </div>
                </div>

                <ConfigInspector options={options} onChange={updateOptions} />
              </div>

              <ActionFooter
                audioCount={workspace.audios.length}
                docCount={workspace.docs.length + workspace.baseNotes.length}
                keyCount={apiKeys.keys.length}
                isRunning={pipeline.status === "running"}
                estimate={audioEstimate.estimate}
                estimating={audioEstimate.estimating}
                onStart={handleStartPipeline}
                onEnqueue={handleEnqueue}
                onGoToKeys={() => setActiveView("keys")}
              />
            </>
          ) : activeView === "progress" ? (
            <div className="flex-1 overflow-y-auto">
              <RunProgressView
                status={pipeline.status}
                rows={pipeline.rows}
                description={pipeline.description}
                completed={pipeline.completed}
                total={pipeline.total}
                elapsedSec={pipeline.elapsedSec}
                estimatedTotalSec={estimatedTotalSec}
                result={pipeline.result}
                error={pipeline.error}
                onCancel={() => {
                  queue.setQueueRunning(false);
                  void pipeline.cancel();
                }}
                onBackToStudio={handleBackToStudio}
                onOpenLogs={() => setActiveView("logs")}
                onEditMarkdown={
                  pipeline.result?.markdowns?.length
                    ? () =>
                        setEditorState({
                          open: true,
                          mdPaths: pipeline.result!.markdowns!,
                          outputDir: pipeline.result!.output_dir,
                        })
                    : undefined
                }
                onPreview={(paths) => setPreviewState({ open: true, paths })}
              />
            </div>
          ) : activeView === "history" ? (
            <div className="flex-1 overflow-y-auto">
              <HistoryView
                entries={history.entries}
                loading={history.loading}
                onEditMarkdown={(entry) =>
                  setEditorState({
                    open: true,
                    mdPaths: entry.markdowns,
                    outputDir: entry.outputDir,
                  })
                }
                onPreview={(entry) => {
                  const combined = [
                    ...entry.outputs.filter((p) => {
                      const low = p.toLowerCase();
                      return low.endsWith(".pdf") || low.endsWith(".md");
                    }),
                    ...entry.markdowns,
                  ].filter((p, idx, arr) => arr.indexOf(p) === idx);
                  setPreviewState({ open: true, paths: combined });
                }}
                onGoToStudio={() => setActiveView("studio")}
                onDelete={history.removeEntry}
                onClearAll={history.clearAll}
              />
            </div>
          ) : activeView === "keys" ? (
            <div className="flex-1 overflow-y-auto">
              <ApiKeysView
                keys={apiKeys.keys}
                testMap={apiKeys.testMap}
                loading={apiKeys.loading}
                testing={apiKeys.testing}
                error={apiKeys.error}
                onAdd={apiKeys.add}
                onDelete={apiKeys.remove}
                onTestAll={apiKeys.runTests}
              />
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto">
              <ErrorLogView
                log={errorLog.log}
                sessionLog={errorLog.sessionLog}
                loading={errorLog.loading}
                error={errorLog.error}
                appVersion={pkgJson.version}
                lastTelemetry={pipeline.result?.telemetry}
                onRefresh={errorLog.refresh}
                onClear={errorLog.clear}
                onClearSession={errorLog.clearSession}
              />
            </div>
          )}
        </main>
      </div>

      <MarkdownEditorModal
        open={editorState.open}
        mdPaths={editorState.mdPaths}
        outputDir={editorState.outputDir}
        onClose={() => setEditorState((prev) => ({ ...prev, open: false }))}
      />

      <DocumentPreviewModal
        open={previewState.open}
        paths={previewState.paths}
        onClose={() => setPreviewState((prev) => ({ ...prev, open: false }))}
        onEditMarkdown={(mdPath) => {
          const dir = mdPath.replace(/[\\/][^\\/]+$/, "");
          setEditorState({ open: true, mdPaths: [mdPath], outputDir: dir });
        }}
      />

      <DropOverlay visible={workspace.isDragging} />
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
