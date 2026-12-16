import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import type { ApprovalDecision } from "../types/api";
import type { ApprovalItem } from "../lib/workbenchState";
import { formatJson } from "../lib/format";

interface ApprovalCardProps {
  approval: ApprovalItem;
  onDecide: (approvalId: string, decision: ApprovalDecision) => void;
}

const SOURCE_META: Record<ApprovalItem["source"], { label: string; detail: string }> = {
  workbench: { label: "工作台 · 工具调用", detail: "OpenMinion 工作台请求执行工具" },
  doctor: { label: "AI 医生 · 导出补丁", detail: "AI 医生请求写入优化补丁" },
};

export function ApprovalCard({ approval, onDecide }: ApprovalCardProps) {
  const sourceMeta = SOURCE_META[approval.source];
  const resolved = approval.decision !== null;
  const stateClass = approval.pending
    ? "is-resolving"
    : approval.decision === "allow_once"
      ? "is-allowed"
      : approval.decision === "deny"
        ? "is-denied"
        : "is-waiting";
  const argEntries = Object.keys(approval.args);

  return (
    <article className={`approval-card ${stateClass}`} aria-live="polite">
      <header className="approval-head">
        <span className="approval-icon" aria-hidden="true">
          <ShieldAlert size={18} />
        </span>
        <div className="approval-heading">
          <div className="approval-topline">
            <span className="approval-title">需要你的审批</span>
            <span className={`source-chip source-${approval.source}`}>{sourceMeta.label}</span>
          </div>
          <div className="approval-tool-line">
            <span className="approval-tool-prefix">请求工具</span>
            <code className="tool-name">{approval.tool_name}</code>
            <span className="approval-source-detail">{sourceMeta.detail}</span>
          </div>
        </div>
        {resolved ? (
          <span
            className={`approval-state-badge ${
              approval.decision === "allow_once" ? "state-allowed" : "state-denied"
            }`}
          >
            {approval.decision === "allow_once" ? "已允许" : "已拒绝"}
          </span>
        ) : (
          <span className="approval-state-badge state-pending">待审批</span>
        )}
      </header>

      <div className="approval-risk">
        <AlertTriangle size={15} aria-hidden="true" />
        <span>{approval.risk_summary}</span>
      </div>

      {argEntries.length > 0 ? (
        <details className="approval-args" open>
          <summary>调用参数（JSON）</summary>
          <pre className="json-block">{formatJson(approval.args)}</pre>
        </details>
      ) : (
        <div className="approval-args-empty">本次调用无可展示参数（空对象）。</div>
      )}

      {approval.error ? (
        <div className="inline-alert inline-alert-error" role="alert">
          <AlertTriangle size={14} />
          <span>提交审批失败：{approval.error}</span>
        </div>
      ) : null}

      {resolved ? (
        <div
          className={`approval-resolved ${
            approval.decision === "allow_once" ? "resolved-allowed" : "resolved-denied"
          }`}
        >
          {approval.decision === "allow_once" ? (
            <>
              <CheckCircle2 size={16} />
              <span>该项操作已获允许（仅本次生效），OpenMinion 将继续执行。</span>
            </>
          ) : (
            <>
              <Ban size={16} />
              <span>该项操作已被拒绝，OpenMinion 将跳过该工具调用。</span>
            </>
          )}
        </div>
      ) : (
        <div className="approval-actions">
          <button
            type="button"
            className="btn btn-danger-outline"
            disabled={approval.pending}
            onClick={() => onDecide(approval.approval_id, "deny")}
          >
            {approval.pending ? <Loader2 size={15} className="spin" /> : <XCircle size={15} />}
            拒绝
          </button>
          <button
            type="button"
            className="btn btn-accent"
            disabled={approval.pending}
            onClick={() => onDecide(approval.approval_id, "allow_once")}
          >
            {approval.pending ? <Loader2 size={15} className="spin" /> : <CheckCircle2 size={15} />}
            允许本次
          </button>
        </div>
      )}
    </article>
  );
}
