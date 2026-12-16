"""Two idempotent, high-fidelity offline demo traces seeded through real analyzers."""

from __future__ import annotations

import json
from datetime import UTC, datetime, timedelta
from functools import lru_cache
from typing import Any

from minion_xray.analyzer.cache_diff import compute_cache_bust_diff
from minion_xray.analyzer.context import parse_context_segments
from minion_xray.analyzer.rules import analyze_run_findings
from minion_xray.analyzer.tokenizer import estimate_cost_usd
from minion_xray.models import (
    CacheBustDiff,
    DiagnosisReport,
    HealthFinding,
    LLMCallRecord,
    ProtocolKind,
    TraceRunSummary,
)
from minion_xray.storage.db import TraceStore

BLOAT_RUN_ID = "demo-bloat-tax"
CACHE_RUN_ID = "demo-cache-bust"
_DEMO_IDS = (BLOAT_RUN_ID, CACHE_RUN_ID)

_BLOAT_SYSTEM = "You are Minion X-Ray's debugging engineer. Diagnose the failing auth refresh test by inspecting source files and command output. Keep changes minimal."
_BLOAT_USER = "CI 上 tests/test_auth.py 的会话刷新用例失败，请定位根因并给出修复方案。请先查看构建日志与相关源码，再运行测试验证。"
_BLOAT_PYTEST_ERROR = "============================= test session starts ==============================\nplatform linux -- Python 3.12.4, pytest-8.3.2\ncollected 6 items\n\ntests/test_auth.py::test_refresh_rotates_session FAILED\nE   AssertionError: expected status 401 for reused refresh token, got 200\nE   assert 200 == 401\ntests/test_auth.py::test_refresh_rejects_expired_token PASSED\n========================= 1 failed, 1 passed in 0.42s ========================="
_REVIEW_USER = "请审查 PR #482：auth 模块的 refresh token 轮换与会话刷新逻辑。重点关注重放攻击、并发刷新以及中间件校验顺序。"
_SYSTEM_TEMPLATE = "You are Minion X-Ray's meticulous senior code reviewer.\nCurrent time: {timestamp}\nReview pull request #482 for correctness, security and test coverage. Cite file paths and line numbers. Answer in Chinese."
_SESSION_CODE = "def refresh_session(token: str) -> Session:\n    claims = decode_token(token)\n    if claims.expired or claims.jti in revoke_list:\n        raise Unauthorized()\n    return issue_session(rotate=True)"
_MIDDLEWARE_CODE = "class AuthMiddleware:\n    async def __call__(self, request, call_next):\n        session = resolve_session(request.cookies)\n        request.state.user = session.user if session else None\n        return await call_next(request)"
_GREP_RESULT = "tests/test_auth.py:41: refresh_session(expired_token)\ntests/test_auth.py:58: refresh_session(reused_token)\ntests/test_auth.py:72: concurrent_refresh(session)"
_ANTHROPIC_TOOLS: list[dict[str, Any]] = json.loads(
    """[
      {"name": "read_file", "description": "Read a repository file", "input_schema": {"type": "object", "properties": {"path": {"type": "string"}}, "required": ["path"]}},
      {"name": "grep", "description": "Search the repository", "input_schema": {"type": "object", "properties": {"pattern": {"type": "string"}, "path": {"type": "string"}}, "required": ["pattern"]}}
    ]"""
)
_BLOAT_REPORT_TEMPLATE = """{
  "health_score": 34, "executive_summary": "本次 7 轮修 Bug 会话被第 3 轮读入的约 1.4 万 tokens build.log 拖垮：该日志在随后 4 轮（第 4–7 轮）被完整重复携带，造成约 <dead_waste> tokens 的死重复利税；同时第 5–7 轮以相同参数重复运行 pytest 却未吸收失败信息，陷入原地打转。",
  "root_causes": [
    {"category": "BLOAT_TOOL_OUTPUT", "call_index": 3, "explanation": "read_file(build.log) 一次性注入约 1.4 万 tokens 的重复编译错误日志。", "impact_tokens": <bloat_waste>},
    {"category": "DEAD_WEIGHT_CONTEXT", "call_index": 5, "explanation": "同一份 build.log tool_result 在第 3–7 轮持续重复出现，按 occurrences-1 计费。", "impact_tokens": <dead_waste>},
    {"category": "LOOP_THRASHING", "call_index": 7, "explanation": "连续 3 轮以相同参数 run_pytest(tests/test_auth.py) 重试，错误输出完全相同。", "impact_tokens": 0}
  ],
  "recommendations": [
    {"priority": 1, "title": "截断超大构建日志", "concrete_change": "对 build.log 仅保留前 80 行与末尾错误摘要，中间重复帧折叠为计数。", "expected_token_saving_pct": 85.0},
    {"priority": 2, "title": "将死重工具输出移出后续上下文", "concrete_change": "把 build.log 结论改写为 6 行摘要，并在下一轮请求中替换原始 tool_result。", "expected_token_saving_pct": 70.0},
    {"priority": 3, "title": "打破 pytest 重试循环", "concrete_change": "停止重复运行同一命令，要求先比较失败断言并修改 session.ts 的 token 重用校验。", "expected_token_saving_pct": 20.0}
  ],
  "cache_audit_summary": "前缀仅追加新消息、未被篡改，缓存命中率随会话增长稳定爬升至约 94%，无缓存击穿。", "tool_audit_summary": "read_file(build.log) 为唯一超大输出；run_pytest 连续 3 轮参数与失败输出完全重复。"
}"""
_CACHE_REPORT_TEMPLATE = """{
  "health_score": 58, "executive_summary": "前 3 轮 Prompt Cache 命中率已爬升至 91%，但第 4 轮 System Prompt 中注入的秒级时间戳由 09:42:17 变为 09:42:18，导致已发送前缀在 system 段时间戳秒位分叉，命中率瞬间归零，预计额外浪费约 <bust_waste> tokens 的缓存重算成本。",
  "root_causes": [
    {"category": "CACHE_BUST", "call_index": 4, "explanation": "动态时间戳位于可缓存前缀最前部的 System Prompt，秒级变化使后续所有工具定义与消息缓存全部失效。", "impact_tokens": <bust_waste>}
  ],
  "recommendations": [
    {"priority": 1, "title": "把动态时间戳移出 System Prompt", "concrete_change": "将 Current time 注入到当轮 user 消息末尾，保持 system、tools 与历史消息逐字节稳定。", "expected_token_saving_pct": 60.0},
    {"priority": 2, "title": "冻结可缓存前缀", "concrete_change": "把 Prompt 拆为静态前缀（system + tools）与动态尾部，并为静态前缀设置显式 cache_control。", "expected_token_saving_pct": 40.0},
    {"priority": 3, "title": "监控缓存命中率突变", "concrete_change": "在代理层记录每轮 cache_hit_ratio，一旦较上一轮下跌超过 25% 立即告警并输出 LCP 分叉片段。", "expected_token_saving_pct": 15.0}
  ],
  "cache_audit_summary": "第 4 轮 system 段秒级时间戳变动造成前缀分叉，命中率 91% → 0%。", "tool_audit_summary": "代码审查仅使用小型 read_file/grep 结果，无超大输出、死重上下文或工具循环。"
}"""


@lru_cache(maxsize=1)
def _build_build_log() -> str:
    lines = [
        f"[build] src/modules/auth/session.ts:{100 + i}:17 - error TS2345: "
        f"Argument of type 'SessionToken' is not assignable to 'VerifiedClaims'. (frame {i:04d})"
        for i in range(1, 401)
    ]
    lines.append("Build failed with 400 errors. Full trace written to build.log.")
    return "\n".join(lines)


def _chat_pair(tool_id: str, name: str, args: dict[str, Any], result: str) -> list[dict[str, Any]]:
    call = {
        "id": tool_id,
        "type": "function",
        "function": {"name": name, "arguments": json.dumps(args, ensure_ascii=False)},
    }
    return [
        {"role": "assistant", "content": "", "tool_calls": [call]},
        {"role": "tool", "tool_call_id": tool_id, "name": name, "content": result},
    ]


def _bloat_messages(round_index: int) -> list[dict[str, Any]]:
    messages: list[dict[str, Any]] = [
        {"role": "system", "content": _BLOAT_SYSTEM},
        {"role": "user", "content": _BLOAT_USER},
    ]
    test_code = "def test_refresh_rotates_session(client):\n    old = login(client)\n    assert refresh(client, old).status_code == 401"
    events = [
        (2, "call_pkg", "read_file", {"path": "package.json"}, '{"name":"minion-xray"}'),
        (3, "call_log", "read_file", {"path": "build.log"}, _build_build_log()),
        (4, "call_test", "read_file", {"path": "tests/test_auth.py"}, test_code),
    ]
    events += [
        (
            n,
            f"call_pytest_{n}",
            "run_pytest",
            {"test_path": "tests/test_auth.py"},
            _BLOAT_PYTEST_ERROR,
        )
        for n in range(5, 8)
    ]
    for threshold, tool_id, name, args, result in events:
        if round_index >= threshold:
            messages += _chat_pair(tool_id, name, args, result)
    return messages


def _bloat_body(round_index: int) -> dict[str, Any]:
    return {"model": "deepseek-chat", "messages": _bloat_messages(round_index), "temperature": 0}


def _anthropic_pair(
    tool_id: str, name: str, args: dict[str, Any], result: str
) -> list[dict[str, Any]]:
    assistant = {
        "role": "assistant",
        "content": [
            {"type": "text", "text": f"我先调用 {name} 检查相关实现。"},
            {"type": "tool_use", "id": tool_id, "name": name, "input": args},
        ],
    }
    tool_result = {
        "role": "user",
        "content": [{"type": "tool_result", "tool_use_id": tool_id, "content": result}],
    }
    return [assistant, tool_result]


def _cache_messages(round_index: int) -> list[dict[str, Any]]:
    messages: list[dict[str, Any]] = [{"role": "user", "content": _REVIEW_USER}]
    if round_index >= 2:
        messages += _anthropic_pair(
            "toolu_read_session", "read_file", {"path": "src/auth/session.ts"}, _SESSION_CODE
        )
    if round_index >= 3:
        messages += [
            {"role": "assistant", "content": "会话刷新实现未校验 jti 重用，存在重放风险。"},
            {"role": "user", "content": "继续检查中间件与测试覆盖。"},
        ]
    if round_index >= 4:
        messages += _anthropic_pair(
            "toolu_read_mw", "read_file", {"path": "src/middleware/auth.ts"}, _MIDDLEWARE_CODE
        )
    if round_index >= 5:
        messages += [
            {"role": "assistant", "content": "中间件顺序正确，但缺少并发刷新测试断言。"},
            {"role": "user", "content": "检查测试中 refreshSession 的覆盖情况。"},
        ]
    if round_index >= 6:
        messages += _anthropic_pair(
            "toolu_grep", "grep", {"pattern": "refreshSession", "path": "tests/"}, _GREP_RESULT
        )
    return messages


def _cache_body(round_index: int) -> dict[str, Any]:
    stamp = "2026-12-16 09:42:17" if round_index <= 3 else "2026-12-16 09:42:18"
    return {
        "model": "claude-sonnet-5",
        "max_tokens": 1024,
        "system": _SYSTEM_TEMPLATE.format(timestamp=stamp),
        "tools": _ANTHROPIC_TOOLS,
        "messages": _cache_messages(round_index),
    }


def _insert_demo_call(
    store: TraceStore,
    *,
    run_id: str,
    call_index: int,
    ts: datetime,
    protocol: ProtocolKind,
    body: dict[str, Any],
    cached_tokens: int,
    output_tokens: int,
    total_input_tokens: int,
    cache_diff: CacheBustDiff | None,
) -> LLMCallRecord:
    raw_segments = parse_context_segments(protocol, body)
    input_tokens = total_input_tokens or sum(s.estimated_tokens for s in raw_segments)
    segments = parse_context_segments(protocol, body, total_input_tokens=input_tokens)
    cached = min(input_tokens, max(0, cached_tokens))
    ratio = round(cached / input_tokens, 6) if input_tokens > 0 else 0.0
    labels = list(dict.fromkeys(seg.label for seg in segments if seg.kind == "tool_call"))
    record = LLMCallRecord(
        call_id=f"{run_id}-call-{call_index}",
        run_id=run_id,
        call_index=call_index,
        ts=ts.isoformat(timespec="milliseconds").replace("+00:00", "Z"),
        protocol=protocol,
        model=str(body.get("model", "")),
        latency_ms=1500 + call_index * 180,
        ttft_ms=320 + call_index * 20,
        status_code=200,
        input_tokens=input_tokens,
        output_tokens=output_tokens,
        cached_input_tokens=cached,
        cache_hit_ratio=ratio,
        usage_source="provider",
        estimated_cost_usd=estimate_cost_usd(
            str(body.get("model", "")), input_tokens, output_tokens, cached
        ),
        segments=segments,
        cache_diff=cache_diff,
        tool_calls=labels,
    )
    return store.insert_call(record, json.dumps(body, ensure_ascii=False))


def _report_from_template(
    run_id: str, template: str, findings: list[HealthFinding]
) -> DiagnosisReport:
    waste = {
        code: sum(item.wasted_tokens for item in findings if item.code == code)
        for code in ("BLOAT_TOOL_OUTPUT", "DEAD_WEIGHT_CONTEXT", "CACHE_BUST")
    }
    text = template
    for key, code in (
        ("bloat_waste", "BLOAT_TOOL_OUTPUT"),
        ("dead_waste", "DEAD_WEIGHT_CONTEXT"),
        ("bust_waste", "CACHE_BUST"),
    ):
        text = text.replace(f"<{key}>", str(waste[code]))
    return DiagnosisReport.model_validate({**json.loads(text), "run_id": run_id})


def _persist(store: TraceStore, run_id: str, calls: list[LLMCallRecord], template: str) -> None:
    findings = analyze_run_findings(run_id, calls)
    store.replace_findings(run_id, findings)
    store.save_diagnosis(_report_from_template(run_id, template, findings))
    store.update_run_status(run_id, "completed")


def _seed_calls(
    store: TraceStore,
    *,
    run_id: str,
    title: str,
    session_id: str,
    protocol: ProtocolKind,
    bodies: list[dict[str, Any]],
    inputs: list[int],
    cached_inputs: list[int],
    outputs: list[int],
    base: datetime,
    step_seconds: int,
) -> list[LLMCallRecord]:
    run = store.create_run(title=title, run_id=run_id, session_id=session_id, source="demo")
    calls: list[LLMCallRecord] = []
    for index, body in enumerate(bodies, 1):
        diff: CacheBustDiff | None = None
        if index >= 2:
            prev_ratio = round(cached_inputs[index - 2] / inputs[index - 2], 6)
            curr_ratio = round(cached_inputs[index - 1] / inputs[index - 1], 6)
            diff = compute_cache_bust_diff(
                protocol,
                bodies[index - 2],
                body,
                call_index=index,
                prev_call_index=index - 1,
                prev_cache_hit_ratio=prev_ratio,
                curr_cache_hit_ratio=curr_ratio,
                prev_input_tokens=inputs[index - 2],
            )
        calls.append(
            _insert_demo_call(
                store,
                run_id=run.run_id,
                call_index=index,
                ts=base + timedelta(seconds=index * step_seconds),
                protocol=protocol,
                body=body,
                cached_tokens=cached_inputs[index - 1],
                output_tokens=outputs[index - 1],
                total_input_tokens=inputs[index - 1],
                cache_diff=diff,
            )
        )
    return calls


def _seed_bloat_demo(store: TraceStore) -> None:
    bodies = [_bloat_body(index) for index in range(1, 8)]
    inputs = [
        sum(seg.estimated_tokens for seg in parse_context_segments("openai_chat", body))
        for body in bodies
    ]
    ratios = [0.0, 0.52, 0.81, 0.86, 0.90, 0.92, 0.94]
    cached_inputs = [round(tokens * ratio) for tokens, ratio in zip(inputs, ratios, strict=True)]
    calls = _seed_calls(
        store,
        run_id=BLOAT_RUN_ID,
        title="Demo · 修复 Auth 会话刷新（14k 日志死重复利税）",
        session_id="demo-session-bloat",
        protocol="openai_chat",
        bodies=bodies,
        inputs=inputs,
        cached_inputs=cached_inputs,
        outputs=[180, 220, 260, 240, 280, 260, 300],
        base=datetime(2026, 12, 15, 14, 10, 0, tzinfo=UTC),
        step_seconds=24,
    )
    _persist(store, BLOAT_RUN_ID, calls, _BLOAT_REPORT_TEMPLATE)


def _seed_cache_demo(store: TraceStore) -> None:
    calls = _seed_calls(
        store,
        run_id=CACHE_RUN_ID,
        title="Demo · 代码审查（System 时间戳击穿 Prompt Cache）",
        session_id="demo-session-cache",
        protocol="anthropic_messages",
        bodies=[_cache_body(index) for index in range(1, 7)],
        inputs=[190, 450, 700, 760, 1020, 1450],
        cached_inputs=[0, 279, 637, 0, 653, 1290],
        outputs=[220, 260, 310, 340, 320, 360],
        base=datetime(2026, 12, 16, 9, 42, 15, tzinfo=UTC),
        step_seconds=19,
    )
    _persist(store, CACHE_RUN_ID, calls, _CACHE_REPORT_TEMPLATE)


def load_demo_traces(store: TraceStore) -> list[TraceRunSummary]:
    """Seed both demo traces idempotently and return their latest summaries."""

    for run_id in _DEMO_IDS:
        if store.run_exists(run_id):
            store.delete_run(run_id)
    _seed_bloat_demo(store)
    _seed_cache_demo(store)
    summaries = {item.run_id: item for item in store.list_runs()}
    return [summaries[run_id] for run_id in _DEMO_IDS if run_id in summaries]
