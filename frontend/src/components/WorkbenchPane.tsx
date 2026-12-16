import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  Bot,
  Info,
  KeyRound,
  Loader2,
  Send,
  Sparkles,
  Square,
  Terminal,
  User,
} from "lucide-react";
import type { ApprovalDecision, PermissionMode } from "../types/api";
import type { RunWorkbenchState } from "../lib/workbenchState";
import { PERMISSION_LABELS, formatClock, truncate } from "../lib/format";
import { ApprovalCard } from "./ApprovalCard";

interface WorkbenchPaneProps {
  runId: string | null;
  runTitle: string | null;
  workbench: RunWorkbenchState;
  permissionMode: PermissionMode | null;
  onSend: (message: string) => void;
  onDecide: (approvalId: string, decision: ApprovalDecision) => void;
  onCancel: () => void;
}

const EXAMPLE_TASKS: string[] = [
  "梳理当前仓库结构，指出最值得优先处理的 3 个问题",
  "阅读 README 并总结这个项目的核心能力与启动方式",
  "运行测试，定位失败用例并尝试修复",
  "检查依赖配置，给出简短的健康度评估",
];

export function WorkbenchPane({
  runId,
  runTitle,
  workbench,
  permissionMode,
  onSend,
  onDecide,
  onCancel,
}: WorkbenchPaneProps) {
  const [input, setInput] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const busy = workbench.sending || workbench.activeTurnId !== null;
  const canCancel = workbench.activeTurnId !== null;
  const hasTranscript =
    workbench.messages.length > 0 ||
    workbench.approvals.length > 0 ||
    workbench.streamingStatus.length > 0 ||
    workbench.streamingText.length > 0 ||
    busy;

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [
    workbench.messages.length,
    workbench.approvals.length,
    workbench.streamingStatus.length,
    workbench.streamingText.length,
    busy,
  ]);

  const submit = (): void => {
    const text = input.trim();
    if (!text || busy) {
      return;
    }
    onSend(text);
    setInput("");
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      submit();
    }
  };

  const applyExample = (task: string): void => {
    setInput(task);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  return (
    <section className="pane pane-workbench" aria-label="OpenMinion 工作台">
      <header className="pane-head">
        <div className="pane-title-group">
          <span className="pane-icon pane-icon-workbench">
            <Terminal size={18} />
          </span>
          <div>
            <h2 className="pane-title">OpenMinion 工作台</h2>
            <p className="pane-subtitle">直接驱动 Agent 执行任务 · X-Ray 实时透视每一轮调用</p>
          </div>
        </div>
        <div className="session-meta" aria-label="会话标识">
          <span className="meta-pill" title={workbench.sessionId ?? "尚未建立会话"}>
            <KeyRound size={12} />
            session: <code>{workbench.sessionId ? truncate(workbench.sessionId, 14) : "—"}</code>
          </span>
          <span className="meta-pill" title={workbench.threadId ?? "尚未建立线程"}>
            thread: <code>{workbench.threadId ? truncate(workbench.threadId, 14) : "—"}</code>
          </span>
          {workbench.sessionId ? <span className="resume-chip">续聊 · resume</span> : null}
        </div>
      </header>

      <div className="chat-scroll" ref={scrollRef}>
        <div className="run-context-banner">
          <Info size={14} />
          <span>
            {runId
              ? `当前 Run：${runTitle ?? runId}（${truncate(runId, 22)}）`
              : "当前未绑定 Run：发送首个任务后将自动创建新的 Trace Run。"}
            {permissionMode ? ` · 权限模式：${PERMISSION_LABELS[permissionMode]}` : ""}
          </span>
        </div>

        {!hasTranscript ? (
          <div className="chat-empty">
            <div className="chat-empty-art">
              <Sparkles size={26} />
            </div>
            <h3>向 OpenMinion 下达第一个任务</h3>
            <p>
              你的消息会交给 OpenMinion Agent 真实执行；右侧 X-Ray 将同步展示每一轮 Prompt
              构成、缓存命中与健康病灶。
            </p>
          </div>
        ) : null}

        {workbench.messages.map((message) => (
          <div
            key={message.id}
            className={`msg-row msg-${message.role} msg-kind-${message.kind}`}
          >
            <div className="msg-avatar" aria-hidden="true">
              {message.role === "user" ? <User size={15} /> : <Bot size={15} />}
            </div>
            <div className="msg-bubble">
              <div className="msg-meta">
                <span className="msg-author">
                  {message.role === "user" ? "你" : "OpenMinion"}
                </span>
                <span className="msg-time num">{formatClock(message.ts)}</span>
              </div>
              <div className="msg-text">{message.text}</div>
            </div>
          </div>
        ))}

        {workbench.approvals.length > 0 ? (
          <div className="approval-stack">
            {workbench.approvals.map((approval) => (
              <ApprovalCard key={approval.approval_id} approval={approval} onDecide={onDecide} />
            ))}
          </div>
        ) : null}

        {busy ? (
          <div className="stream-card" aria-live="polite">
            <div className="stream-head">
              <Loader2 size={15} className="spin" />
              <span className="stream-title">
                {workbench.sending ? "正在提交任务…" : "OpenMinion 正在执行…"}
              </span>
              {workbench.activeTurnId ? (
                <span className="turn-chip num" title={workbench.activeTurnId}>
                  turn {truncate(workbench.activeTurnId, 12)}
                </span>
              ) : null}
            </div>
            {workbench.streamingStatus.length > 0 ? (
              <ul className="stream-steps">
                {workbench.streamingStatus.map((line, index) => (
                  <li
                    key={`${index}-${line}`}
                    className={`stream-step ${
                      index === workbench.streamingStatus.length - 1 ? "is-current" : ""
                    }`}
                  >
                    <span className="step-dot" aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            {workbench.streamingText.length > 0 ? (
              <div className="stream-text">
                {workbench.streamingText}
                <span className="stream-caret" aria-hidden="true" />
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <footer className="composer">
        <div className="example-row">
          <span className="example-label">快捷示例</span>
          {EXAMPLE_TASKS.map((task) => (
            <button
              key={task}
              type="button"
              className="example-chip"
              disabled={busy}
              title={task}
              onClick={() => applyExample(task)}
            >
              {task}
            </button>
          ))}
        </div>
        <div className="composer-box">
          <textarea
            id="workbench-input"
            ref={textareaRef}
            className="composer-input"
            value={input}
            rows={3}
            placeholder="描述要交给 OpenMinion 的任务…（Ctrl+Enter 发送）"
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={handleKeyDown}
            aria-label="工作台任务输入"
          />
          <div className="composer-actions">
            <span className="composer-hint">
              <kbd>Ctrl</kbd> + <kbd>Enter</kbd> 发送
            </span>
            {canCancel ? (
              <button type="button" className="btn btn-danger-outline" onClick={onCancel}>
                <Square size={13} fill="currentColor" />
                停止
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn-accent"
              disabled={busy || input.trim().length === 0}
              onClick={submit}
            >
              {busy ? <Loader2 size={15} className="spin" /> : <Send size={15} />}
              {workbench.sending ? "提交中…" : "发送"}
            </button>
          </div>
        </div>
      </footer>
    </section>
  );
}
