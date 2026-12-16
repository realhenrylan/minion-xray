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
  { value: "ask", label: "Ask Every Time (ask)", desc: "Show an approval card before each tool call; choose Allow Once or Deny" },
  { value: "read_only", label: "Read-Only (read_only)", desc: "Allow reads and searches only; block file writes and mutations" },
  { value: "workspace_auto", label: "Workspace Auto (workspace_auto)", desc: "Auto-approve routine tool calls inside the workspace to reduce interruptions" },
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
      setLocalError("Enter a model name (model).");
      return;
    }
    if (upstreamBaseUrl.trim().length === 0) {
      setLocalError("Enter an upstream Base URL under Advanced Options.");
      return;
    }
    if (workspaceDir.trim().length === 0) {
      setLocalError("Enter the OpenMinion workspace directory (workspace_dir).");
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
                Model &amp; Permission Settings
              </h2>
              <p className="modal-subtitle">
                Configure the model provider, API key, workspace directory, and tool permissions for OpenMinion.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={saving}
            aria-label="Close settings"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body settings-body">
          <section className="form-section">
            <div className="form-label-row">
              <label className="form-label">Model Provider Preset</label>
              <span className="form-hint">Switching presets auto-fills the default model and upstream URL</span>
            </div>
            <div className="preset-grid" role="radiogroup" aria-label="Model provider presets">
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
                    <span className="preset-model">{info.default_model || "Custom model"}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <div className="form-grid">
            <div className="form-field">
              <label className="form-label" htmlFor="settings-model">
                Model Name (model)
              </label>
              <input
                id="settings-model"
                className="text-input"
                type="text"
                value={model}
                disabled={saving}
                placeholder="e.g. deepseek-chat"
                onChange={(event) => setModel(event.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="settings-workspace">
                Workspace Directory (workspace_dir)
              </label>
              <input
                id="settings-workspace"
                className="text-input mono-input"
                type="text"
                value={workspaceDir}
                disabled={saving}
                placeholder="Directory the OpenMinion agent can operate in"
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
                      ? `Leave blank to keep the current key (${settings.api_key_masked})`
                      : `Enter API key${
                          selectedPreset?.api_key_env
                            ? ` (env: ${selectedPreset.api_key_env})`
                            : ""
                        }`
                  }
                  onChange={(event) => setApiKey(event.target.value)}
                />
                <button
                  type="button"
                  className="icon-btn key-toggle"
                  onClick={() => setShowKey((visible) => !visible)}
                  aria-label={showKey ? "Hide API key" : "Show API key"}
                  title={showKey ? "Hide" : "Show"}
                >
                  {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              {settings.has_api_key ? (
                <div className="key-configured-hint">
                  <CheckCircle2 size={14} />
                  <span>
                    API key configured: <code className="code-chip">{settings.api_key_masked}</code>
                    . Leave blank to keep the existing key.
                  </span>
                </div>
              ) : (
                <div className="form-hint">
                  No API key configured yet; add one to call models from the selected provider.
                </div>
              )}
            </div>

            <div className="form-field form-field-full">
              <span className="form-label">
                <ShieldCheck size={14} className="inline-icon" />
                Tool Permission Mode (permission_mode)
              </span>
              <div className="mode-options" role="radiogroup" aria-label="Permission mode">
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
              Advanced Options (usually unchanged)
            </summary>
            <div className="advanced-body">
              <label className="form-label" htmlFor="settings-upstream">
                Upstream Base URL (upstream_base_url)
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
                Only change this for custom gateways or self-hosted inference endpoints; otherwise keep the preset default.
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
            Cancel
          </button>
          <button type="submit" className="btn btn-accent" disabled={saving}>
            {saving ? <Loader2 size={15} className="spin" /> : <CheckCircle2 size={15} />}
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </form>
    </div>
  );
}
