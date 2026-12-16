import { useEffect } from "react";
import { GitCompareArrows, X } from "lucide-react";
import type { CacheBustDiff } from "../types/api";
import { formatPercent, formatTokens } from "../lib/format";

interface CacheDiffModalProps {
  diff: CacheBustDiff;
  onClose: () => void;
}

interface SnippetSplit {
  prevPrefix: string;
  prevRest: string;
  currPrefix: string;
  currRest: string;
  localOffset: number;
}

function splitSnippets(prev: string, curr: string): SnippetSplit {
  const limit = Math.min(prev.length, curr.length);
  let index = 0;
  while (index < limit && prev[index] === curr[index]) {
    index += 1;
  }
  return {
    prevPrefix: prev.slice(0, index),
    prevRest: prev.slice(index),
    currPrefix: curr.slice(0, index),
    currRest: curr.slice(index),
    localOffset: index,
  };
}

function EmptyMark() {
  return <span className="diff-empty">（片段在此结束）</span>;
}

export function CacheDiffModal({ diff, onClose }: CacheDiffModalProps) {
  useEffect(() => {
    const handleKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const split = splitSnippets(diff.prev_snippet, diff.curr_snippet);
  const identical = split.prevRest.length === 0 && split.currRest.length === 0;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card modal-wide cache-diff-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cache-diff-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <div className="modal-title-group">
            <span className="modal-icon modal-icon-danger">
              <GitCompareArrows size={18} />
            </span>
            <div>
              <h2 id="cache-diff-title" className="modal-title">
                缓存分叉 Diff
              </h2>
              <p className="modal-subtitle">
                第 {diff.prev_call_index} 轮 → 第 {diff.call_index} 轮 · Prompt Cache 前缀击穿诊断
              </p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭缓存分叉详情">
            <X size={18} />
          </button>
        </div>

        <div className="diff-summary-grid">
          <div className="diff-summary-tile">
            <span className="diff-tile-label">命中率骤降</span>
            <span className="diff-tile-value num">
              <span className="hit-prev">{formatPercent(diff.prev_cache_hit_ratio, 0)}</span>
              <span className="hit-arrow">→</span>
              <span className="hit-curr">{formatPercent(diff.curr_cache_hit_ratio, 0)}</span>
            </span>
          </div>
          <div className="diff-summary-tile">
            <span className="diff-tile-label">分叉所在分段</span>
            <span className="diff-tile-value diff-tile-mono">{diff.divergence_section}</span>
          </div>
          <div className="diff-summary-tile">
            <span className="diff-tile-label">首个分叉字符偏移</span>
            <span className="diff-tile-value num">#{diff.lcp_char_offset}</span>
          </div>
          <div className="diff-summary-tile diff-summary-waste">
            <span className="diff-tile-label">估算浪费 Token</span>
            <span className="diff-tile-value num">
              -{formatTokens(diff.estimated_wasted_tokens)}
            </span>
          </div>
        </div>

        <div className="diff-note">
          上下文前缀在第 <span className="num">{diff.lcp_char_offset}</span>{" "}
          个字符处首次分叉，位于{" "}
          <span className="code-chip">{diff.divergence_section}</span> 分段；此后所有 Token
          无法复用上一轮缓存。
        </div>

        <div className="diff-panels">
          <div className="diff-panel diff-panel-prev">
            <div className="diff-panel-head">
              <span className="diff-tag diff-tag-prev">上一轮 #{diff.prev_call_index}</span>
              <span className="diff-panel-meta num">
                缓存命中 {formatPercent(diff.prev_cache_hit_ratio, 0)}
              </span>
            </div>
            <pre className="diff-code">
              <span className="diff-common">{split.prevPrefix}</span>
              {split.prevRest.length > 0 ? (
                <mark className="diff-del">{split.prevRest}</mark>
              ) : identical ? null : (
                <EmptyMark />
              )}
            </pre>
          </div>

          <div className="diff-panel diff-panel-curr">
            <div className="diff-panel-head">
              <span className="diff-tag diff-tag-curr">本轮 #{diff.call_index}</span>
              <span className="diff-panel-meta num">
                缓存命中 {formatPercent(diff.curr_cache_hit_ratio, 0)}
              </span>
            </div>
            <pre className="diff-code">
              <span className="diff-common">{split.currPrefix}</span>
              {split.currRest.length > 0 ? (
                <mark className="diff-add">{split.currRest}</mark>
              ) : identical ? null : (
                <EmptyMark />
              )}
            </pre>
          </div>
        </div>

        <div className="diff-legend">
          <span className="diff-legend-item">
            <span className="diff-swatch diff-swatch-common" />
            两轮一致的缓存前缀
          </span>
          <span className="diff-legend-item">
            <span className="diff-swatch diff-swatch-del" />
            上一轮内容（本轮已改变）
          </span>
          <span className="diff-legend-item">
            <span className="diff-swatch diff-swatch-add" />
            本轮新内容（导致前缀击穿）
          </span>
          <span className="diff-local-offset">
            {identical
              ? "两段片段内容一致，分叉位于全局偏移处"
              : `片段内首个分叉位于第 ${split.localOffset} 个字符`}
          </span>
        </div>

        <div className="modal-foot">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            关闭
          </button>
        </div>
      </div>
    </div>
  );
}
