import type { LLMCallRecord } from "../types/api";
import { formatPercent, formatTokens, truncate } from "../lib/format";

interface CallsListProps {
  calls: LLMCallRecord[];
  selectedCallIndex: number | null;
  onSelectCall: (callIndex: number) => void;
}

export function CallsList({ calls, selectedCallIndex, onSelectCall }: CallsListProps) {
  return (
    <div className="call-list" role="listbox" aria-label="调用轮次列表">
      {calls.map((call) => {
        const isSelected = call.call_index === selectedCallIndex;
        return (
          <button
            key={call.call_id}
            type="button"
            role="option"
            aria-selected={isSelected}
            className={`call-row ${isSelected ? "is-selected" : ""}`}
            onClick={() => onSelectCall(call.call_index)}
          >
            <span className="call-row-index num">#{call.call_index}</span>
            <span className="call-row-main">
              <span className="call-row-top">
                <span className="call-row-model">{truncate(call.model, 24)}</span>
                {call.cache_diff ? <span className="bust-flag">缓存分叉</span> : null}
                {call.usage_source === "estimated" ? (
                  <span className="estimate-flag">估算</span>
                ) : null}
              </span>
              <span className="call-row-meta num">
                入 {formatTokens(call.input_tokens)} · 出 {formatTokens(call.output_tokens)} ·{" "}
                {call.cache_hit_ratio > 0 || call.cached_input_tokens > 0
                  ? `命中 ${formatPercent(call.cache_hit_ratio, 0)}`
                  : "未命中缓存"}
              </span>
            </span>
            <span className="call-row-side num">
              {formatPercent(call.cache_hit_ratio, 0)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
