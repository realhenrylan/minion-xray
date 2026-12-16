import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  RefreshCw,
  X,
} from "lucide-react";
import type { ProviderSettings, WSEvent } from "./types/api";
import type { Theme } from "./lib/format";
import {
  THEME_STORAGE_KEY,
  readInitialTheme,
  type ToastKind,
  type ToastMessage,
} from "./lib/traceHelpers";
import { selectRunWorkbench } from "./lib/workbenchState";
import { useEventSocket } from "./hooks/useEventSocket";
import { useTraceWorkspace } from "./hooks/useTraceWorkspace";
import { useWorkbenchController } from "./hooks/useWorkbenchController";
import { TopBar } from "./components/TopBar";
import { SettingsModal } from "./components/SettingsModal";
import { WorkbenchPane } from "./components/WorkbenchPane";
import { XRayPane } from "./components/XRayPane";
import { EmptyGuide } from "./components/EmptyGuide";

export default function App() {
  const workspace = useTraceWorkspace();
  const {
    health,
    settings,
    presets,
    runs,
    runsLoaded,
    selectedRunId,
    runDetail,
    runLoading,
    runError,
    bootstrapError,
    loadingDemo,
    creatingRun,
    deletingRun,
    diagnosing,
    diagnosisError,
    settingsSaving,
    settingsError,
    bootstrap,
    refreshRuns,
    selectRun,
    reloadDetail,
    loadDemo,
    createNewRun,
    deleteSelectedRun,
    saveSettings,
    startDiagnosis,
    applyEvent,
  } = workspace;

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastSeqRef = useRef(0);
  const [theme, setTheme] = useState<Theme>(readInitialTheme);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Storage may be unavailable; theme still applies for this session.
    }
  }, [theme]);

  const toggleTheme = useCallback((): void => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const dismissToast = useCallback((id: number): void => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback((kind: ToastKind, text: string): void => {
    toastSeqRef.current += 1;
    const id = toastSeqRef.current;
    setToasts((prev) => [...prev.slice(-3), { id, kind, text }]);
    window.setTimeout(
      () => {
        setToasts((prev) => prev.filter((toast) => toast.id !== id));
      },
      kind === "error" ? 7000 : 4000,
    );
  }, []);

  const handleRunsChanged = useCallback((): void => {
    void refreshRuns();
  }, [refreshRuns]);

  const workbench = useWorkbenchController({
    selectedRunId,
    permissionMode: settings?.permission_mode ?? "ask",
    onSelectRun: selectRun,
    onRunsChanged: handleRunsChanged,
    onNotify: notify,
  });
  const { handleEvent: handleWorkbenchEvent, hydrateSession } = workbench;

  const handleWsEvent = useCallback(
    (event: WSEvent): void => {
      handleWorkbenchEvent(event);
      applyEvent(event);
    },
    [handleWorkbenchEvent, applyEvent],
  );

  const wsStatus = useEventSocket(handleWsEvent);

  useEffect(() => {
    if (runDetail !== null && runDetail.session_id.length > 0) {
      hydrateSession(runDetail.run_id, runDetail.session_id);
    }
  }, [runDetail, hydrateSession]);

  const handleLoadDemo = useCallback((): void => {
    void loadDemo().then((error) => {
      if (error !== null) {
        notify("error", `加载离线 Demo 失败：${error}`);
      } else {
        notify("success", "离线 Demo 已加载：demo-bloat-tax");
      }
    });
  }, [loadDemo, notify]);

  const handleCreateRun = useCallback((): void => {
    void createNewRun().then((error) => {
      if (error !== null) {
        notify("error", `新建 Run 失败：${error}`);
      } else {
        notify("success", "已创建新的 Trace Run");
      }
    });
  }, [createNewRun, notify]);

  const handleDeleteRun = useCallback((): void => {
    void deleteSelectedRun().then((error) => {
      if (error !== null) {
        notify("error", `删除 Run 失败：${error}`);
      } else {
        notify("success", "已删除当前 Trace Run");
      }
    });
  }, [deleteSelectedRun, notify]);

  const handleOpenSettings = useCallback((): void => {
    if (settings === null) {
      notify("error", "设置尚未加载，请稍后重试");
      void bootstrap();
      return;
    }
    setSettingsOpen(true);
  }, [settings, notify, bootstrap]);

  const handleCloseSettings = useCallback((): void => {
    if (!settingsSaving) {
      setSettingsOpen(false);
    }
  }, [settingsSaving]);

  const handleSaveSettings = useCallback(
    (payload: ProviderSettings): void => {
      void saveSettings(payload).then((ok) => {
        if (ok) {
          setSettingsOpen(false);
          notify("success", "模型设置已保存");
        }
      });
    },
    [saveSettings, notify],
  );

  const handleDiagnose = useCallback(
    (exportPatch: boolean): void => {
      void startDiagnosis(exportPatch).then((error) => {
        if (error !== null) {
          notify("error", `AI 医生诊断失败：${error}`);
        } else {
          notify(
            "info",
            exportPatch
              ? "已发起 AI 医生诊断，导出优化补丁时将在左侧请求审批"
              : "已发起 OpenMinion AI 医生诊断",
          );
        }
      });
    },
    [startDiagnosis, notify],
  );

  const handleFocusComposer = useCallback((): void => {
    const input = document.getElementById("workbench-input");
    if (input instanceof HTMLTextAreaElement) {
      input.focus();
      input.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, []);

  const selectedRunWorkbench = selectRunWorkbench(workbench.state, selectedRunId);
  const selectedRunTitle =
    runs.find((run) => run.run_id === selectedRunId)?.title ??
    (runDetail !== null && runDetail.run_id === selectedRunId ? runDetail.title : null);

  return (
    <div className="app-shell">
      <TopBar
        health={health}
        settings={settings}
        runs={runs}
        selectedRunId={selectedRunId}
        theme={theme}
        wsStatus={wsStatus}
        loadingDemo={loadingDemo}
        creatingRun={creatingRun}
        deletingRun={deletingRun}
        onSelectRun={selectRun}
        onCreateRun={handleCreateRun}
        onDeleteRun={handleDeleteRun}
        onLoadDemo={handleLoadDemo}
        onOpenSettings={handleOpenSettings}
        onToggleTheme={toggleTheme}
      />

      {bootstrapError !== null ? (
        <div className="app-banner" role="status">
          <AlertTriangle size={15} />
          <span className="app-banner-text">后端服务尚未完全就绪：{bootstrapError}</span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => void bootstrap()}
          >
            <RefreshCw size={13} />
            重试连接
          </button>
        </div>
      ) : null}

      <main className="workspace">
        <section className="workspace-left" aria-label="OpenMinion 工作台">
          <WorkbenchPane
            runId={selectedRunId}
            runTitle={selectedRunTitle}
            workbench={selectedRunWorkbench}
            permissionMode={settings?.permission_mode ?? null}
            onSend={workbench.sendTurn}
            onDecide={workbench.decideApproval}
            onCancel={workbench.cancelTurn}
          />
        </section>
        <section className="workspace-right" aria-label="X-Ray 上下文分析与诊断">
          {runsLoaded && runs.length === 0 ? (
            <EmptyGuide
              loadingDemo={loadingDemo}
              creatingRun={creatingRun}
              onLoadDemo={handleLoadDemo}
              onCreateRun={handleCreateRun}
              onFocusComposer={handleFocusComposer}
            />
          ) : (
            <XRayPane
              runId={selectedRunId}
              run={runDetail}
              loading={runLoading}
              error={runError}
              theme={theme}
              diagnosing={diagnosing}
              diagnosisError={diagnosisError}
              onDiagnose={handleDiagnose}
              onReload={reloadDetail}
            />
          )}
        </section>
      </main>

      {settingsOpen && settings !== null ? (
        <SettingsModal
          settings={settings}
          presets={presets}
          saving={settingsSaving}
          error={settingsError}
          onSave={handleSaveSettings}
          onClose={handleCloseSettings}
        />
      ) : null}

      <div className="toast-stack" aria-live="polite">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast toast-${toast.kind}`}
            role={toast.kind === "error" ? "alert" : "status"}
          >
            <span className="toast-icon" aria-hidden="true">
              {toast.kind === "success" ? (
                <CheckCircle2 size={15} />
              ) : toast.kind === "error" ? (
                <AlertCircle size={15} />
              ) : (
                <Info size={15} />
              )}
            </span>
            <span className="toast-text">{toast.text}</span>
            <button
              type="button"
              className="toast-close"
              aria-label="关闭通知"
              onClick={() => dismissToast(toast.id)}
            >
              <X size={13} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
