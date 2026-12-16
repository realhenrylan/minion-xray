import { useState } from "react";
import {
  ChevronDown,
  Cpu,
  Loader2,
  Moon,
  Plus,
  ScanLine,
  Settings,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Sun,
  Trash2,
} from "lucide-react";
import type {
  HealthResponse,
  ProviderSettingsView,
  TraceRunSummary,
} from "../types/api";
import type { WSConnectionStatus } from "../lib/wsClient";
import type { Theme } from "../lib/format";
import { PERMISSION_LABELS, truncate } from "../lib/format";
import { DiagnosticsPopover } from "./DiagnosticsPopover";

interface TopBarProps {
  health: HealthResponse | null;
  settings: ProviderSettingsView | null;
  runs: TraceRunSummary[];
  selectedRunId: string | null;
  theme: Theme;
  wsStatus: WSConnectionStatus;
  loadingDemo: boolean;
  creatingRun: boolean;
  deletingRun: boolean;
  onSelectRun: (runId: string | null) => void;
  onCreateRun: () => void;
  onDeleteRun: () => void;
  onLoadDemo: () => void;
  onOpenSettings: () => void;
  onToggleTheme: () => void;
}

const WS_LABELS: Record<WSConnectionStatus, string> = {
  connected: "实时连接",
  reconnecting: "重连中…",
  disconnected: "已断开",
};

export function TopBar({
  health,
  settings,
  runs,
  selectedRunId,
  theme,
  wsStatus,
  loadingDemo,
  creatingRun,
  deletingRun,
  onSelectRun,
  onCreateRun,
  onDeleteRun,
  onLoadDemo,
  onOpenSettings,
  onToggleTheme,
}: TopBarProps) {
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const selectedExists = runs.some((run) => run.run_id === selectedRunId);
  const modelMissing =
    settings !== null && !settings.has_api_key && settings.preset !== "ollama";

  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="brand" title={health ? `Minion X-Ray v${health.version} · OpenMinion ${health.openminion_version}` : "Minion X-Ray"}>
          <span className="brand-mark" aria-hidden="true">
            <ScanLine size={19} />
          </span>
          <span className="brand-text">
            <span className="brand-name">Minion X-Ray</span>
            <span className="brand-sub">OpenMinion Workbench</span>
          </span>
        </div>

        <div className="run-controls">
          <div className="run-select-wrap">
            <select
              className="run-select"
              aria-label="选择 Trace Run"
              value={selectedRunId ?? ""}
              onChange={(event) => onSelectRun(event.target.value === "" ? null : event.target.value)}
            >
              <option value="">选择 Trace Run…</option>
              {selectedRunId !== null && !selectedExists ? (
                <option value={selectedRunId}>{truncate(selectedRunId, 24)}</option>
              ) : null}
              {runs.map((run) => (
                <option key={run.run_id} value={run.run_id}>
                  {run.title} · {run.source === "demo" ? "Demo" : "实时"} · {run.call_count} 轮
                </option>
              ))}
            </select>
            <ChevronDown size={14} className="run-select-chevron" aria-hidden="true" />
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onCreateRun}
            disabled={creatingRun}
          >
            {creatingRun ? <Loader2 size={14} className="spin" /> : <Plus size={14} />}
            新建 Run
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-delete"
            onClick={onDeleteRun}
            disabled={selectedRunId === null || deletingRun}
            title={selectedRunId === null ? "当前没有选中的 Run" : "删除当前 Run"}
          >
            {deletingRun ? <Loader2 size={14} className="spin" /> : <Trash2 size={14} />}
            删除
          </button>
        </div>

        <button
          type="button"
          className="btn btn-demo"
          onClick={onLoadDemo}
          disabled={loadingDemo}
          title="加载内置离线 Trace（含缓存击穿与上下文膨胀案例）并切换到 demo-bloat-tax"
        >
          {loadingDemo ? <Loader2 size={15} className="spin" /> : <Sparkles size={15} />}
          {loadingDemo ? "正在载入 Demo…" : "加载离线 Demo"}
        </button>
      </div>

      <div className="topbar-right">
        <div className="status-capsules" aria-label="当前模型与权限">
          <span
            className={`status-capsule ${modelMissing ? "capsule-warn" : ""}`}
            title={modelMissing ? "尚未配置 API Key，点击「模型设置」完成配置" : "当前模型配置"}
          >
            <Cpu size={13} />
            <span className="capsule-preset">{settings?.preset ?? "未配置"}</span>
            <span className="capsule-divider" aria-hidden="true" />
            <span className="capsule-value">{settings?.model ?? "—"}</span>
            {modelMissing ? <span className="capsule-dot" aria-hidden="true" /> : null}
          </span>
          <span className="status-capsule" title="工作台权限模式">
            <ShieldCheck size={13} />
            <span className="capsule-value">
              {settings ? PERMISSION_LABELS[settings.permission_mode] : "—"}
            </span>
          </span>
        </div>

        <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenSettings}>
          <Settings size={14} />
          模型设置
        </button>

        <div className="popover-anchor">
          <button
            type="button"
            className={`btn btn-secondary btn-sm ${diagnosticsOpen ? "is-active" : ""}`}
            onClick={() => setDiagnosticsOpen((open) => !open)}
            aria-expanded={diagnosticsOpen}
            aria-haspopup="dialog"
          >
            <Stethoscope size={14} />
            运行时诊断
          </button>
          {diagnosticsOpen ? (
            <DiagnosticsPopover onClose={() => setDiagnosticsOpen(false)} />
          ) : null}
        </div>

        <span
          className={`ws-pill ws-${wsStatus}`}
          title="WebSocket /ws/events 实时事件连接状态"
          role="status"
        >
          <span className="ws-dot" aria-hidden="true" />
          {WS_LABELS[wsStatus]}
        </span>

        <button
          type="button"
          className="icon-btn theme-toggle"
          onClick={onToggleTheme}
          title={theme === "light" ? "切换到深色主题" : "切换到浅色主题"}
          aria-label={theme === "light" ? "切换到深色主题" : "切换到浅色主题"}
        >
          {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
        </button>
      </div>
    </header>
  );
}
