import { useState, type CSSProperties } from "react";
import {
  AlertCircle,
  Database,
  FileCode2,
  Loader2,
  Sparkles,
  Stethoscope,
  Wrench,
} from "lucide-react";
import type { DiagnosisReport, TraceRunDetail } from "../types/api";
import {
  formatPctValue,
  formatTokens,
  formatTimestamp,
  healthTone,
} from "../lib/format";

interface DoctorPanelProps {
  run: TraceRunDetail | null;
  diagnosing: boolean;
  error: string | null;
  onDiagnose: (exportPatch: boolean) => void;
}

interface ScoreStyle extends CSSProperties {
  "--score"?: number;
}

function DoctorReportView({ report, updatedAt }: { report: DiagnosisReport; updatedAt: string | null }) {
  const tone = healthTone(report.health_score);
  const causes = [...report.root_causes].sort((a, b) => b.impact_tokens - a.impact_tokens);
  const recommendations = [...report.recommendations].sort((a, b) => {
    if (a.priority !== b.priority) {
      return a.priority - b.priority;
    }
    return b.expected_token_saving_pct - a.expected_token_saving_pct;
  });
  const ringStyle: ScoreStyle = { "--score": Math.min(100, Math.max(0, report.health_score)) };

  return (
    <div className="doctor-report">
      <section className="doctor-hero">
        <div className={`score-ring tone-${tone}`} style={ringStyle} aria-label={`健康评分 ${report.health_score}`}>
          <div className="score-ring-inner">
            <span className="score-number num">{report.health_score}</span>
            <span className="score-denom">/ 100</span>
          </div>
        </div>
        <div className="doctor-hero-body">
          <div className="eyebrow">
            OpenMinion 诊断报告 · {updatedAt ? formatTimestamp(updatedAt) : report.run_id}
          </div>
          <p className="doctor-summary">{report.executive_summary}</p>
        </div>
      </section>

      <div className="audit-grid">
        <section className="audit-card">
          <div className="audit-card-head">
            <span className="audit-icon audit-icon-cache">
              <Database size={16} />
            </span>
            <div>
              <h4 className="audit-title">Prompt Cache 审计</h4>
              <span className="audit-sub">Cache Audit Subagent</span>
            </div>
          </div>
          <p className="audit-text">
            {report.cache_audit_summary.trim().length > 0
              ? report.cache_audit_summary
              : "该 Subagent 未返回额外 Cache 审计结论。"}
          </p>
        </section>
        <section className="audit-card">
          <div className="audit-card-head">
            <span className="audit-icon audit-icon-tools">
              <Wrench size={16} />
            </span>
            <div>
              <h4 className="audit-title">工具调用审计</h4>
              <span className="audit-sub">Tool Audit Subagent</span>
            </div>
          </div>
          <p className="audit-text">
            {report.tool_audit_summary.trim().length > 0
              ? report.tool_audit_summary
              : "该 Subagent 未返回额外工具审计结论。"}
          </p>
        </section>
      </div>

      <section className="doctor-section">
        <h4 className="doctor-section-title">根因分析（按影响 Token 排序）</h4>
        {causes.length > 0 ? (
          <ol className="cause-list">
            {causes.map((cause, index) => (
              <li key={`${cause.category}-${cause.call_index}-${index}`} className="cause-item">
                <div className="cause-head">
                  <span className="cause-rank num">#{index + 1}</span>
                  <span className="code-chip">{cause.category}</span>
                  <span className="cause-call">第 {cause.call_index} 轮</span>
                  <span className="cause-impact num">
                    影响约 {formatTokens(cause.impact_tokens)} Token
                  </span>
                </div>
                <p className="cause-text">{cause.explanation}</p>
              </li>
            ))}
          </ol>
        ) : (
          <div className="muted-line">未报告明确根因。</div>
        )}
      </section>

      <section className="doctor-section">
        <h4 className="doctor-section-title">优化建议（按优先级排序）</h4>
        {recommendations.length > 0 ? (
          <ol className="rec-list">
            {recommendations.map((rec, index) => (
              <li key={`${rec.priority}-${rec.title}-${index}`} className={`rec-item priority-${Math.min(5, Math.max(1, rec.priority))}`}>
                <div className="rec-head">
                  <span className="priority-badge">P{rec.priority}</span>
                  <span className="rec-title">{rec.title}</span>
                  <span className="rec-saving num">
                    预计节省 {formatPctValue(rec.expected_token_saving_pct, 1)}
                  </span>
                </div>
                <p className="rec-text">{rec.concrete_change}</p>
              </li>
            ))}
          </ol>
        ) : (
          <div className="muted-line">未返回优化建议。</div>
        )}
      </section>

      <footer className="evidence-footer">
        <div className="evidence-title">
          <FileCode2 size={14} />
          诊断证据元信息
        </div>
        <div className="evidence-grid">
          <div className="evidence-cell">
            <span className="evidence-label">openminion_session_id</span>
            <code className="evidence-value">{report.openminion_session_id ?? "—"}</code>
          </div>
          <div className="evidence-cell">
            <span className="evidence-label">openminion_run_id</span>
            <code className="evidence-value">{report.openminion_run_id ?? "—"}</code>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function DoctorPanel({ run, diagnosing, error, onDiagnose }: DoctorPanelProps) {
  const [exportPatch, setExportPatch] = useState(false);
  const report = run?.latest_diagnosis ?? null;

  return (
    <div className="doctor-panel">
      <section className="doctor-actions">
        <div className="doctor-actions-copy">
          <h3 className="card-title">
            <Stethoscope size={16} />
            OpenMinion AI 医生
          </h3>
          <p className="card-hint">
            调度 Cache 审计与工具审计两个 OpenMinion Subagent，为当前 Run 生成结构化优化处方。
          </p>
        </div>
        <div className="doctor-actions-controls">
          <label className={`checkbox-label ${diagnosing ? "is-disabled" : ""}`}>
            <input
              type="checkbox"
              checked={exportPatch}
              disabled={diagnosing || !run}
              onChange={(event) => setExportPatch(event.target.checked)}
            />
            <span>导出优化补丁（演示审批弹窗）</span>
          </label>
          <button
            type="button"
            className="btn btn-accent"
            disabled={!run || diagnosing}
            onClick={() => onDiagnose(exportPatch)}
          >
            {diagnosing ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />}
            {diagnosing ? "AI 医生会诊中…" : "一键让 OpenMinion AI 医生诊断"}
          </button>
        </div>
      </section>

      {error ? (
        <div className="inline-alert inline-alert-error" role="alert">
          <AlertCircle size={16} />
          <span>诊断失败：{error}</span>
        </div>
      ) : null}

      {diagnosing ? (
        <div className="doctor-running">
          <Loader2 size={16} className="spin" />
          <span>OpenMinion AI 医生正在会诊：Cache 审计 Subagent 与工具审计 Subagent 执行中…</span>
        </div>
      ) : null}

      {report ? (
        <DoctorReportView report={report} updatedAt={run?.updated_at ?? null} />
      ) : !diagnosing ? (
        <div className="doctor-empty">
          <div className="doctor-empty-icon">
            <Stethoscope size={22} />
          </div>
          <div>
            <h4>尚未生成诊断报告</h4>
            <p>
              点击上方按钮，让 OpenMinion AI 医生审视当前 Run 的缓存命中曲线、上下文膨胀与工具调用轨迹，输出带 Token 节省估算的优化处方。
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
