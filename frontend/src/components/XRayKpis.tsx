import { ArrowDownUp, Database, DollarSign, HeartPulse } from "lucide-react";
import type { TraceRunDetail } from "../types/api";
import { formatPercent, formatTokens, formatUsd, healthTone } from "../lib/format";

const DIAGNOSIS_LABELS: Record<TraceRunDetail["diagnosis_status"], string> = {
  none: "未诊断",
  running: "诊断中",
  completed: "已诊断",
  failed: "诊断失败",
};

interface XRayKpisProps {
  run: TraceRunDetail;
}

export function XRayKpis({ run }: XRayKpisProps) {
  const totalTokens = run.input_tokens + run.output_tokens;
  const health = run.health_score;
  const healthClass = health === null ? "none" : healthTone(health);

  return (
    <div className="kpi-grid">
      <article className="kpi-card">
        <div className="kpi-head">
          <span className="kpi-label">总 Token（输入 / 输出）</span>
          <span className="kpi-icon kpi-icon-accent">
            <ArrowDownUp size={15} />
          </span>
        </div>
        <div className="kpi-value num">{formatTokens(totalTokens)}</div>
        <div className="kpi-sub num">
          入 {formatTokens(run.input_tokens)} · 出 {formatTokens(run.output_tokens)}
        </div>
      </article>
      <article className="kpi-card">
        <div className="kpi-head">
          <span className="kpi-label">Prompt Cache 命中率</span>
          <span className="kpi-icon kpi-icon-success">
            <Database size={15} />
          </span>
        </div>
        <div className="kpi-value num">{formatPercent(run.cache_hit_ratio, 1)}</div>
        <div className="kpi-sub num">已省下 {formatTokens(run.cached_input_tokens)} Token</div>
      </article>
      <article className="kpi-card">
        <div className="kpi-head">
          <span className="kpi-label">估算花费（USD）</span>
          <span className="kpi-icon kpi-icon-warn">
            <DollarSign size={15} />
          </span>
        </div>
        <div className="kpi-value num">{formatUsd(run.total_estimated_cost_usd)}</div>
        <div className="kpi-sub">按模型定价与 Token 用量估算</div>
      </article>
      <article className={`kpi-card kpi-health tone-${healthClass}`}>
        <div className="kpi-head">
          <span className="kpi-label">健康评分 / 病灶数</span>
          <span className="kpi-icon kpi-icon-health">
            <HeartPulse size={15} />
          </span>
        </div>
        <div className="kpi-value num">
          {health === null ? "—" : health}
          <span className="kpi-unit">/ 100</span>
        </div>
        <div className="kpi-sub num">
          病灶 {run.finding_count} 个 · {DIAGNOSIS_LABELS[run.diagnosis_status]}
        </div>
      </article>
    </div>
  );
}
