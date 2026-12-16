import { GitCompareArrows, Wrench } from "lucide-react";
import type { LLMCallRecord } from "../types/api";
import {
  PROTOCOL_LABELS,
  SEGMENT_LABELS,
  formatMs,
  formatPercent,
  formatTimestamp,
  formatTokens,
  formatUsd,
} from "../lib/format";

interface CallInspectorProps {
  call: LLMCallRecord;
  onOpenDiff: (callIndex: number) => void;
}

export function CallInspector({ call, onOpenDiff }: CallInspectorProps) {
  const usageIsProvider = call.usage_source === "provider";
  return (
    <div className="call-inspector">
      <div className="call-inspector-head">
        <div className="call-inspector-title">
          <span className="call-index-badge">#{call.call_index}</span>
          <div>
            <div className="call-model">{call.model}</div>
            <div className="call-subtle">
              {PROTOCOL_LABELS[call.protocol]} · {formatTimestamp(call.ts)} · HTTP {call.status_code}
            </div>
          </div>
        </div>
        <span
          className={`usage-badge ${usageIsProvider ? "usage-provider" : "usage-estimated"}`}
          title={
            usageIsProvider
              ? "Token 用量由模型服务商 usage 字段直接回传"
              : "服务商未返回 usage，由 X-Ray 根据上下文分段估算"
          }
        >
          {usageIsProvider ? "usage · provider 实测" : "usage · estimated 估算"}
        </span>
      </div>

      <div className="metric-strip">
        <div className="metric-cell">
          <span className="metric-label">延迟</span>
          <span className="metric-value">{formatMs(call.latency_ms)}</span>
        </div>
        <div className="metric-cell">
          <span className="metric-label">TTFT 首字</span>
          <span className="metric-value">{formatMs(call.ttft_ms)}</span>
        </div>
        <div className="metric-cell">
          <span className="metric-label">输入 Token</span>
          <span className="metric-value">{formatTokens(call.input_tokens)}</span>
        </div>
        <div className="metric-cell">
          <span className="metric-label">输出 Token</span>
          <span className="metric-value">{formatTokens(call.output_tokens)}</span>
        </div>
        <div className="metric-cell">
          <span className="metric-label">缓存命中</span>
          <span className="metric-value">{formatPercent(call.cache_hit_ratio, 0)}</span>
        </div>
        <div className="metric-cell">
          <span className="metric-label">估算花费</span>
          <span className="metric-value">{formatUsd(call.estimated_cost_usd)}</span>
        </div>
      </div>

      <div className="section-subhead">
        <span>上下文分段占比</span>
        <span className="section-subtle">
          共 {formatTokens(call.input_tokens)} 输入 Token · {call.segments.length} 个分段
        </span>
      </div>

      <div className="segment-bar" role="img" aria-label="本轮上下文分段占比条">
        {call.segments.map((segment, index) => {
          const width = Math.max(0, Math.min(100, segment.share_ratio * 100));
          if (width <= 0) {
            return null;
          }
          return (
            <div
              key={`${segment.kind}-${index}`}
              className={`segment-bar-part seg-bg-${segment.kind}`}
              style={{ width: `${width}%` }}
              title={`${SEGMENT_LABELS[segment.kind]} · ${segment.label}：${formatTokens(
                segment.estimated_tokens,
              )} Token（${formatPercent(segment.share_ratio, 1)}）`}
            />
          );
        })}
      </div>

      <div className="segment-list">
        {call.segments.map((segment, index) => (
          <div key={`${segment.kind}-${index}`} className="segment-row">
            <div className="segment-row-top">
              <span className="segment-row-name">
                <span className={`legend-swatch seg-bg-${segment.kind}`} />
                <span className="segment-kind">{SEGMENT_LABELS[segment.kind]}</span>
                <span className="segment-label">{segment.label}</span>
              </span>
              <span className="segment-row-metrics num">
                {formatTokens(segment.estimated_tokens)} Token · {formatPercent(segment.share_ratio, 1)}
              </span>
            </div>
            <div className="segment-preview" title={segment.preview}>
              {segment.preview.length > 0 ? segment.preview : "（无预览内容）"}
            </div>
          </div>
        ))}
      </div>

      <div className="section-subhead">
        <span>工具调用</span>
        <span className="section-subtle">{call.tool_calls.length} 次</span>
      </div>
      {call.tool_calls.length > 0 ? (
        <div className="tool-chip-row">
          {call.tool_calls.map((tool, index) => (
            <span key={`${tool}-${index}`} className="tool-chip">
              <Wrench size={12} />
              {tool}
            </span>
          ))}
        </div>
      ) : (
        <div className="muted-line">本轮未调用工具</div>
      )}

      <div className="call-inspector-foot">
        {call.cache_diff ? (
          <button
            type="button"
            className="btn btn-danger-outline"
            onClick={() => onOpenDiff(call.call_index)}
          >
            <GitCompareArrows size={15} />
            查看缓存分叉 Diff（浪费约 {formatTokens(call.cache_diff.estimated_wasted_tokens)} Token）
          </button>
        ) : (
          <span className="muted-line">本轮未检测到缓存前缀分叉</span>
        )}
      </div>
    </div>
  );
}
