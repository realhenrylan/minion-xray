import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import type {
  PermissionMode,
  ProviderPresetId,
  ProviderPresetInfo,
  ProviderSettings,
  ProviderSettingsView,
} from "../types/api";

interface SettingsModalProps {
  settings: ProviderSettingsView;
  presets: ProviderPresetInfo[];
  saving: boolean;
  error: string | null;
  onSave: (payload: ProviderSettings) => void;
  onClose: () => void;
}

const PERMISSION_OPTIONS: Array<{ value: PermissionMode; label: string; desc: string }> = [
  { value: "ask", label: "逐次询问审批（ask）", desc: "工具调用前弹出审批卡片，由你决定允许本次或拒绝" },
  { value: "read_only", label: "只读模式（read_only）", desc: "仅允许读取与检索，禁止写入文件或执行变更" },
  { value: "workspace_auto", label: "工作区内自动（workspace_auto）", desc: "工作目录内的常规工具调用自动放行，减少打断" },
];

export function SettingsModal({
  settings,
  presets,
  saving,
  error,
  onSave,
  onClose,
}: SettingsModalProps) {
  const [preset, setPreset] = useState<ProviderPresetId>(settings.preset);
  const [model, setModel] = useState(settings.model);
  const [upstreamBaseUrl, setUpstreamBaseUrl] = useState(settings.upstream_base_url);
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [workspaceDir, setWorkspaceDir] = useState(settings.workspace_dir);
  const [permissionMode, setPermissionMode] = useState<PermissionMode>(settings.permission_mode);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape" && !saving) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose, saving]);

  const selectedPreset = presets.find((item) => item.preset === preset) ?? null;

  const choosePreset = (info: ProviderPresetInfo): void => {
    setPreset(info.preset);
    setModel(info.default_model);
    setUpstreamBaseUrl(info.upstream_base_url);
    setLocalError(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (saving) {
      return;
    }
    if (model.trim().length === 0) {
      setLocalError("请填写模型名称（model）。");
      return;
    }
    if (upstreamBaseUrl.trim().length === 0) {
      setLocalError("请在「高级选项」中填写上游 Base URL。");
      return;
    }
    if (workspaceDir.trim().length === 0) {
      setLocalError("请填写 OpenMinion 工作目录（workspace_dir）。");
      return;
    }
    setLocalError(null);
    onSave({
      preset,
      model: model.trim(),
      upstream_base_url: upstreamBaseUrl.trim(),
      api_key: apiKey.trim(),
      workspace_dir: workspaceDir.trim(),
      permission_mode: permissionMode,
    });
  };

  return (
    <div
      className="modal-backdrop"
      onClick={() => {
        if (!saving) {
          onClose();
        }
      }}
    >
      <form
        className="modal-card settings-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        onClick={(event) => event.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className="modal-head">
          <div className="modal-title-group">
            <span className="modal-icon">
              <Settings size={18} />
            </span>
            <div>
              <h2 id="settings-modal-title" className="modal-title">
                模型与权限设置
              </h2>
              <p className="modal-subtitle">
                配置 OpenMinion 使用的模型供应商、API Key、工作目录与工具权限。
              </p>
            </div>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={saving}
            aria-label="关闭设置"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body settings-body">
          <section className="form-section">
            <div className="form-label-row">
              <label className="form-label">模型供应商预设</label>
              <span className="form-hint">切换预设将自动填充默认模型与上游地址</span>
            </div>
            <div className="preset-grid" role="radiogroup" aria-label="模型供应商预设">
              {presets.map((info) => {
                const active = info.preset === preset;
                return (
                  <button
                    key={info.preset}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`preset-option ${active ? "is-selected" : ""}`}
                    disabled={saving}
                    onClick={() => choosePreset(info)}
                  >
                    <span className="preset-name">{info.label}</span>
                    <span className="preset-model">{info.default_model || "自定义模型"}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <div className="form-grid">
            <div className="form-field">
              <label className="form-label" htmlFor="settings-model">
                模型名称（model）
              </label>
              <input
                id="settings-model"
                className="text-input"
                type="text"
                value={model}
                disabled={saving}
                placeholder="例如 deepseek-chat"
                onChange={(event) => setModel(event.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="settings-workspace">
                工作目录（workspace_dir）
              </label>
              <input
                id="settings-workspace"
                className="text-input mono-input"
                type="text"
                value={workspaceDir}
                disabled={saving}
                placeholder="OpenMinion Agent 可操作的工作目录路径"
                onChange={(event) => setWorkspaceDir(event.target.value)}
              />
            </div>

            <div className="form-field form-field-full">
              <label className="form-label" htmlFor="settings-api-key">
                API Key
              </label>
              <div className="key-input-wrap">
                <KeyRound size={15} className="key-input-icon" aria-hidden="true" />
                <input
                  id="settings-api-key"
                  className="text-input key-input"
                  type={showKey ? "text" : "password"}
                  value={apiKey}
                  disabled={saving}
                  autoComplete="off"
                  placeholder={
                    settings.has_api_key
                      ? `留空保持现有 Key（${settings.api_key_masked}）`
                      : `输入 API Key${
                          selectedPreset?.api_key_env
                            ? `（环境变量：${selectedPreset.api_key_env}）`
                            : ""
                        }`
                  }
                  onChange={(event) => setApiKey(event.target.value)}
                />
                <button
                  type="button"
                  className="icon-btn key-toggle"
                  onClick={() => setShowKey((visible) => !visible)}
                  aria-label={showKey ? "隐藏 API Key" : "显示 API Key"}
                  title={showKey ? "隐藏" : "显示"}
                >
                  {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              {settings.has_api_key ? (
                <div className="key-configured-hint">
                  <CheckCircle2 size={14} />
                  <span>
                    已配置 API Key：<code className="code-chip">{settings.api_key_masked}</code>
                    ，留空提交将保持原 Key 不变。
                  </span>
                </div>
              ) : (
                <div className="form-hint">
                  尚未配置 API Key；配置后即可调用所选供应商的模型。
                </div>
              )}
            </div>

            <div className="form-field form-field-full">
              <span className="form-label">
                <ShieldCheck size={14} className="inline-icon" />
                工具权限模式（permission_mode）
              </span>
              <div className="mode-options" role="radiogroup" aria-label="权限模式">
                {PERMISSION_OPTIONS.map((option) => {
                  const active = option.value === permissionMode;
                  return (
                    <label
                      key={option.value}
                      className={`mode-option ${active ? "is-selected" : ""}`}
                    >
                      <input
                        type="radio"
                        name="permission_mode"
                        value={option.value}
                        checked={active}
                        disabled={saving}
                        onChange={() => setPermissionMode(option.value)}
                      />
                      <span className="mode-option-body">
                        <span className="mode-option-label">{option.label}</span>
                        <span className="mode-option-desc">{option.desc}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          <details className="advanced-options">
            <summary>
              <ChevronDown size={15} className="advanced-chevron" aria-hidden="true" />
              高级选项（通常无需修改）
            </summary>
            <div className="advanced-body">
              <label className="form-label" htmlFor="settings-upstream">
                上游 Base URL（upstream_base_url）
              </label>
              <input
                id="settings-upstream"
                className="text-input mono-input"
                type="text"
                value={upstreamBaseUrl}
                disabled={saving}
                placeholder="https://api.example.com/v1"
                onChange={(event) => setUpstreamBaseUrl(event.target.value)}
              />
              <p className="form-hint">
                仅在使用自定义网关或自建推理端点时修改；普通使用保持预设默认值即可。
              </p>
            </div>
          </details>
        </div>

        {(localError ?? error) ? (
          <div className="modal-error-row">
            <div className="inline-alert inline-alert-error" role="alert">
              <AlertCircle size={15} />
              <span>{localError ?? error}</span>
            </div>
          </div>
        ) : null}

        <div className="modal-foot">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
            取消
          </button>
          <button type="submit" className="btn btn-accent" disabled={saving}>
            {saving ? <Loader2 size={15} className="spin" /> : <CheckCircle2 size={15} />}
            {saving ? "保存中…" : "保存设置"}
          </button>
        </div>
      </form>
    </div>
  );
}
