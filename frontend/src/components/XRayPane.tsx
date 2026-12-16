import { useMemo, useState } from "react";
import {
  AlertCircle,
  Loader2,
  MousePointerClick,
  RefreshCw,
  ScanLine,
  Stethoscope,
} from "lucide-react";
import type { TraceRunDetail } from "../types/api";
import type { Theme } from "../lib/format";
import { CallInspector } from "./CallInspector";
import { CallsList } from "./CallsList";
import { CacheChart } from "./CacheChart";
import { CacheDiffModal } from "./CacheDiffModal";
import { ContextChart } from "./ContextChart";
import { DoctorPanel } from "./DoctorPanel";
import { FindingsList } from "./FindingsList";
import { XRayKpis } from "./XRayKpis";

interface XRayPaneProps {
  runId: string | null;
  run: TraceRunDetail | null;
  loading: boolean;
  error: string | null;
  theme: Theme;
  diagnosing: boolean;
  diagnosisError: string | null;
  onDiagnose: (exportPatch: boolean) => void;
  onReload: () => void;
}

type XRayTab = "xray" | "doctor";

interface SelectionState {
  runKey: string | null;
  callIndex: number | null;
}

export function XRayPane({
  runId,
  run,
  loading,
  error,
  theme,
  diagnosing,
  diagnosisError,
  onDiagnose,
  onReload,
}: XRayPaneProps) {
  const [tab, setTab] = useState<XRayTab>("xray");
  const [selection, setSelection] = useState<SelectionState>({ runKey: null, callIndex: null });
  const [diffRequest, setDiffRequest] = useState<SelectionState>({ runKey: null, callIndex: null });

  const calls = useMemo(
    () => [...(run?.calls ?? [])].sort((a, b) => a.call_index - b.call_index),
    [run?.calls],
  );
  const findings = run?.findings ?? [];

  const defaultCallIndex = useMemo(() => {
    const bust = calls.find((call) => call.cache_diff !== null);
    return (bust ?? calls[calls.length - 1])?.call_index ?? null;
  }, [calls]);

  const selectedCallIndex =
    selection.runKey === runId &&
    selection.callIndex !== null &&
    calls.some((call) => call.call_index === selection.callIndex)
      ? selection.callIndex
      : defaultCallIndex;
  const selectedCall = calls.find((call) => call.call_index === selectedCallIndex) ?? null;

  const diffCall =
    diffRequest.runKey === runId && diffRequest.callIndex !== null
      ? calls.find(
          (call) => call.call_index === diffRequest.callIndex && call.cache_diff !== null,
        ) ?? null
      : null;

  const selectCall = (callIndex: number): void => {
    setSelection({ runKey: runId, callIndex });
  };

  const openDiff = (callIndex: number): void => {
    const call = calls.find((item) => item.call_index === callIndex);
    if (call && call.cache_diff) {
      setSelection({ runKey: runId, callIndex });
      setDiffRequest({ runKey: runId, callIndex });
    }
  };

  const closeDiff = (): void => {
    setDiffRequest({ runKey: null, callIndex: null });
  };

  const doctorBusy = diagnosing || run?.diagnosis_status === "running";

  return (
    <section className="pane pane-xray" aria-label="X-Ray 透视">
      <header className="pane-head xray-head">
        <div className="pane-title-group">
          <span className="pane-icon pane-icon-xray">
            <ScanLine size={18} />
          </span>
          <div>
            <h2 className="pane-title">X-Ray 透视</h2>
            <p className="pane-subtitle">上下文构成 · Prompt Cache 命中 · 健康病灶与 AI 医生</p>
          </div>
          {run ? (
            <span className={`source-badge source-${run.source}`}>
              {run.source === "demo" ? "离线 Demo" : "实时采集"}
            </span>
          ) : null}
        </div>
        <div className="xray-head-actions">
          <div className="pivot-tabs" role="tablist" aria-label="右栏视图切换">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "xray"}
              className={`pivot-tab ${tab === "xray" ? "is-active" : ""}`}
              onClick={() => setTab("xray")}
            >
              <ScanLine size={14} />
              调用透视
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "doctor"}
              className={`pivot-tab ${tab === "doctor" ? "is-active" : ""}`}
              onClick={() => setTab("doctor")}
            >
              <Stethoscope size={14} />
              AI 医生
              {doctorBusy ? <span className="live-dot" aria-label="诊断进行中" /> : null}
            </button>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onReload}
            disabled={loading || !runId}
            title="刷新当前 Run"
            aria-label="刷新当前 Run"
          >
            <RefreshCw size={16} className={loading ? "spin" : ""} />
          </button>
        </div>
      </header>

      <div className="pane-body">
        {error ? (
          <div className="inline-alert inline-alert-error" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        ) : null}

        {!runId ? (
          <div className="pane-empty">
            <div className="pane-empty-icon">
              <ScanLine size={26} />
            </div>
            <h3>还没有选中的 Trace Run</h3>
            <p>
              在顶部选择一个 Run，或点击「加载离线 Demo」导入内置的缓存击穿与上下文膨胀案例；也可以直接在左侧工作台发送任务实时采集。
            </p>
          </div>
        ) : loading && !run ? (
          <div className="pane-empty">
            <Loader2 size={24} className="spin" />
            <p>正在解析 Trace Run…</p>
          </div>
        ) : !run ? (
          <div className="pane-empty">
            <h3>无法加载该 Run</h3>
            <p>{error ?? "未找到对应的 Trace 数据。"}</p>
            <button type="button" className="btn btn-secondary" onClick={onReload}>
              <RefreshCw size={14} />
              重试
            </button>
          </div>
        ) : tab === "doctor" ? (
          <DoctorPanel
            run={run}
            diagnosing={doctorBusy}
            error={diagnosisError}
            onDiagnose={onDiagnose}
          />
        ) : (
          <div className="xray-content">
            <XRayKpis run={run} />

            {calls.length === 0 ? (
              <div className="pane-empty compact">
                <div className="pane-empty-icon">
                  <MousePointerClick size={22} />
                </div>
                <h3>该 Run 尚未捕获 LLM 调用</h3>
                <p>在左侧工作台向 OpenMinion 发送任务，调用记录与 Token 剖面会实时出现在这里。</p>
              </div>
            ) : (
              <>
                <div className="charts-grid">
                  <section className="card chart-card">
                    <div className="card-head">
                      <div>
                        <h3 className="card-title">上下文构成与增长</h3>
                        <p className="card-hint">按 call_index 堆叠各分段 Token · 悬浮查看最大分段与工具标签</p>
                      </div>
                    </div>
                    <ContextChart calls={calls} theme={theme} onSelectCall={selectCall} />
                  </section>
                  <section className="card chart-card">
                    <div className="card-head">
                      <div>
                        <h3 className="card-title">Prompt Cache 命中率</h3>
                        <p className="card-hint">点击红色击穿点，直接查看缓存分叉 Diff</p>
                      </div>
                    </div>
                    <CacheChart
                      calls={calls}
                      theme={theme}
                      onSelectCall={selectCall}
                      onOpenDiff={openDiff}
                    />
                  </section>
                </div>

                <section className="card findings-card">
                  <div className="card-head">
                    <div>
                      <h3 className="card-title">健康病灶</h3>
                      <p className="card-hint">按严重程度与浪费 Token 排序 · 点击病灶定位对应轮次</p>
                    </div>
                    <span className="count-badge num">{findings.length}</span>
                  </div>
                  <FindingsList
                    findings={findings}
                    selectedCallIndex={selectedCallIndex}
                    onSelectCall={selectCall}
                  />
                </section>

                <div className="inspect-grid">
                  <section className="card calls-card">
                    <div className="card-head">
                      <div>
                        <h3 className="card-title">调用轮次</h3>
                        <p className="card-hint">共 {calls.length} 轮 · 点击检查分段明细</p>
                      </div>
                    </div>
                    <CallsList
                      calls={calls}
                      selectedCallIndex={selectedCallIndex}
                      onSelectCall={selectCall}
                    />
                  </section>

                  <section className="card inspector-card">
                    <div className="card-head">
                      <div>
                        <h3 className="card-title">分段检查器</h3>
                        <p className="card-hint">Prompt 分段占比、工具调用与生成延迟</p>
                      </div>
                    </div>
                    {selectedCall ? (
                      <CallInspector call={selectedCall} onOpenDiff={openDiff} />
                    ) : (
                      <div className="muted-line inspector-placeholder">
                        点击左侧任意轮次查看分段明细。
                      </div>
                    )}
                  </section>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {diffCall && diffCall.cache_diff ? (
        <CacheDiffModal diff={diffCall.cache_diff} onClose={closeDiff} />
      ) : null}
    </section>
  );
}
