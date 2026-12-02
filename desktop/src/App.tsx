import { useCallback, useState } from "react";
import { ApiKeysView } from "@/components/keys/ApiKeysView";
import { NavRail } from "@/components/layout/NavRail";
import { UpdateBanner } from "@/components/layout/UpdateBanner";
import { ErrorLogView } from "@/components/logs/ErrorLogView";
import { RunProgressView } from "@/components/progress/RunProgressView";
import { ActionFooter } from "@/components/studio/ActionFooter";
import { ConfigInspector, type StudioOptions } from "@/components/studio/ConfigInspector";
import { DropZone, type StudioLayoutMode } from "@/components/studio/DropZone";
import { FileGroupCanvas } from "@/components/studio/FileGroupCanvas";
import { FileTableView } from "@/components/studio/FileTableView";
import { useApiKeys } from "@/hooks/useApiKeys";
import { useAudioEstimate } from "@/hooks/useAudioEstimate";
import { useErrorLog } from "@/hooks/useErrorLog";
import { usePipelineRun } from "@/hooks/usePipelineRun";
import { useTheme } from "@/hooks/useTheme";
import { useUpdater } from "@/hooks/useUpdater";
import { useWorkspaceFiles } from "@/hooks/useWorkspaceFiles";
import type { AppView } from "@/types/pipeline.types";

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
  model: "",
  maxWorkers: 3,
  chunkMinutes: 20,
  noDecisions: false,
  triageThreshold: 0.45,
  noCleanup: false,
  forceRetranscribe: false,
};

export function App() {
  const { theme, toggleTheme } = useTheme();
  const apiKeys = useApiKeys();
  const workspace = useWorkspaceFiles();
  const pipeline = usePipelineRun();
  const updater = useUpdater();

  const [activeView, setActiveView] = useState<AppView>("studio");
  const [studioLayout, setStudioLayout] = useState<StudioLayoutMode>("nodes");
  const [options, setOptions] = useState<StudioOptions>(DEFAULT_OPTIONS);
  const errorLog = useErrorLog(activeView === "logs");
  const audioEstimate = useAudioEstimate(
    workspace.audios.map((a) => a.path),
    options.chunkMinutes,
    apiKeys.keys.length,
  );

  const updateOptions = useCallback((patch: Partial<StudioOptions>) => {
    setOptions((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleStartPipeline = useCallback(() => {
    setActiveView("progress");
    void pipeline.start({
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
    });
  }, [options, pipeline, workspace.audios, workspace.baseNotes, workspace.docs, workspace.folder]);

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
          hasErrorLog={errorLog.hasContent}
          theme={theme}
          onToggleTheme={toggleTheme}
        />

        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {activeView === "studio" ? (
            <>
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
                <div className="flex-1 overflow-y-auto p-5">
                  <div className="mx-auto flex max-w-3xl flex-col gap-5">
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
                          onAddByKind={(kind) => void workspace.chooseFilesForKind(kind)}
                          onRemove={workspace.removeFile}
                          onMoveMany={workspace.moveFilesToKind}
                        />
                      ) : (
                        <FileTableView
                          files={workspace.files}
                          onAddByKind={(kind) => void workspace.chooseFilesForKind(kind)}
                          onToggleDocRole={workspace.toggleDocRole}
                          onRemove={workspace.removeFile}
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
                result={pipeline.result}
                error={pipeline.error}
                onCancel={() => void pipeline.cancel()}
                onBackToStudio={handleBackToStudio}
                onOpenLogs={() => setActiveView("logs")}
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
                loading={errorLog.loading}
                error={errorLog.error}
                onRefresh={errorLog.refresh}
                onClear={errorLog.clear}
              />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
