import { Layers, Loader2, MessageSquarePlus, ScanLine, Sparkles, Stethoscope } from "lucide-react";

interface EmptyGuideProps {
  loadingDemo: boolean;
  creatingRun: boolean;
  onLoadDemo: () => void;
  onCreateRun: () => void;
  onFocusComposer: () => void;
}

const GUIDE_STEPS: Array<{
  num: string;
  icon: typeof Sparkles;
  title: string;
  desc: string;
}> = [
  {
    num: "01",
    icon: Layers,
    title: "加载离线案例",
    desc: "一键导入 demo-bloat-tax，立即获得包含缓存击穿与上下文膨胀的完整 Trace。",
  },
  {
    num: "02",
    icon: ScanLine,
    title: "透视 Token 与缓存",
    desc: "在 X-Ray 图表中查看各轮上下文构成、命中率骤降红点与精确浪费 Token。",
  },
  {
    num: "03",
    icon: Stethoscope,
    title: "让 AI 医生开处方",
    desc: "调度 OpenMinion 审计 Subagent，输出带优先级与节省估算的优化建议。",
  },
];

export function EmptyGuide({
  loadingDemo,
  creatingRun,
  onLoadDemo,
  onCreateRun,
  onFocusComposer,
}: EmptyGuideProps) {
  return (
    <section className="empty-guide" aria-label="快速开始">
      <div className="empty-guide-card">
        <div className="empty-guide-badge">
          <Sparkles size={14} />
          3 步看懂 Minion X-Ray
        </div>
        <h2 className="empty-guide-title">透视 OpenMinion 的每一枚 Token 与每一次缓存击穿</h2>
        <p className="empty-guide-lead">
          当前还没有任何 Trace Run。加载内置离线 Demo，30 秒内看懂上下文膨胀、Prompt Cache
          命中率骤降与 AI 医生优化处方；也可以直接在左侧工作台向 OpenMinion 下达真实任务，实时采集调用数据。
        </p>

        <div className="empty-guide-actions">
          <button type="button" className="btn btn-demo btn-lg" onClick={onLoadDemo} disabled={loadingDemo}>
            {loadingDemo ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />}
            {loadingDemo ? "正在载入 Demo…" : "加载离线 Demo"}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-lg"
            onClick={onCreateRun}
            disabled={creatingRun}
          >
            {creatingRun ? <Loader2 size={16} className="spin" /> : <MessageSquarePlus size={16} />}
            新建空白 Run
          </button>
          <button type="button" className="btn btn-ghost btn-lg" onClick={onFocusComposer}>
            去左侧输入任务 →
          </button>
        </div>

        <div className="empty-guide-steps">
          {GUIDE_STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <article className="guide-step" key={step.num}>
                <div className="guide-step-head">
                  <span className="guide-step-icon">
                    <Icon size={16} />
                  </span>
                  <span className="guide-step-num num">{step.num}</span>
                </div>
                <h4 className="guide-step-title">{step.title}</h4>
                <p className="guide-step-desc">{step.desc}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
