"""Contract tests for src/minion_xray/models.py."""

from __future__ import annotations

from typing import get_args

import pytest
from pydantic import ValidationError

from minion_xray.models import (
    MODEL_PRICING_PER_1M,
    PROVIDER_PRESETS,
    ApprovalDecisionRequest,
    CacheBustDiff,
    ContextSegment,
    CreateRunRequest,
    DiagnoseRequest,
    DiagnosisAction,
    DiagnosisCause,
    DiagnosisReport,
    HealthFinding,
    HealthResponse,
    LLMCallRecord,
    ProviderPresetId,
    ProviderSettings,
    ProviderSettingsView,
    SettingsResponse,
    TraceRunDetail,
    WorkbenchTurnRequest,
    WorkbenchTurnResponse,
    WSEvent,
    WSEventType,
)


def _segment(**overrides: object) -> ContextSegment:
    data: dict[str, object] = {
        "kind": "tool_result",
        "label": "read_file(build.log)",
        "chars": 4200,
        "estimated_tokens": 1050,
        "share_ratio": 0.42,
        "content_hash": "0123456789ab",
        "preview": "build log preview",
    }
    data.update(overrides)
    return ContextSegment.model_validate(data)


def _call(**overrides: object) -> LLMCallRecord:
    data: dict[str, object] = {
        "call_id": "call_1",
        "run_id": "run_abc123",
        "call_index": 1,
        "ts": "2026-12-16T08:12:34.567Z",
        "protocol": "openai_chat",
        "model": "deepseek-chat",
        "latency_ms": 812,
        "ttft_ms": 210,
        "status_code": 200,
        "input_tokens": 2500,
        "output_tokens": 180,
        "cached_input_tokens": 1000,
        "cache_hit_ratio": 0.4,
        "usage_source": "provider",
        "estimated_cost_usd": 0.0009,
        "segments": [_segment()],
        "cache_diff": None,
        "tool_calls": ["read_file"],
    }
    data.update(overrides)
    return LLMCallRecord.model_validate(data)


def test_provider_presets_cover_all_literal_ids() -> None:
    expected = set(get_args(ProviderPresetId))
    assert set(PROVIDER_PRESETS) == expected
    assert len(PROVIDER_PRESETS) == 8
    for preset_id, info in PROVIDER_PRESETS.items():
        assert info.preset == preset_id
        assert info.upstream_base_url.startswith(("http://", "https://"))
        assert info.default_model
        assert info.openminion_provider
        assert info.api_key_env


def test_deepseek_preset_matches_spec_defaults() -> None:
    deepseek = PROVIDER_PRESETS["deepseek"]
    assert deepseek.upstream_base_url == "https://api.deepseek.com/v1"
    assert deepseek.openminion_provider == "openai"
    assert deepseek.api_key_env == "DEEPSEEK_API_KEY"


def test_model_pricing_table_has_positive_and_free_entries() -> None:
    assert "deepseek-chat" in MODEL_PRICING_PER_1M
    assert "gpt-4.1-mini" in MODEL_PRICING_PER_1M
    paid = MODEL_PRICING_PER_1M["deepseek-chat"]
    assert paid.input_per_1m_usd >= 0
    assert paid.output_per_1m_usd >= 0
    assert paid.cached_input_per_1m_usd <= paid.input_per_1m_usd
    assert MODEL_PRICING_PER_1M["llama3.1"].input_per_1m_usd == 0.0


def test_provider_settings_defaults() -> None:
    settings = ProviderSettings(
        preset="deepseek",
        model="deepseek-chat",
        upstream_base_url="https://api.deepseek.com/v1",
        api_key="sk-secret",
        workspace_dir="D:/work/demo",
    )
    assert settings.permission_mode == "ask"
    assert settings.api_key == "sk-secret"


def test_provider_settings_rejects_invalid_preset_and_empty_model() -> None:
    with pytest.raises(ValidationError):
        ProviderSettings(
            preset="unknown",  # type: ignore[arg-type]
            model="x",
            upstream_base_url="https://example.com",
            workspace_dir="D:/work",
        )
    with pytest.raises(ValidationError):
        ProviderSettings(
            preset="openai",
            model="",
            upstream_base_url="https://example.com",
            workspace_dir="D:/work",
        )


def test_provider_settings_view_never_exposes_plaintext_api_key() -> None:
    view = ProviderSettingsView(
        preset="openai",
        model="gpt-4.1-mini",
        upstream_base_url="https://api.openai.com/v1",
        api_key_masked="sk-****cret",
        has_api_key=True,
        workspace_dir="D:/work",
    )
    dumped = view.model_dump()
    assert "api_key" not in dumped
    assert view.api_key_masked == "sk-****cret"
    assert view.has_api_key is True
    serialized = view.model_dump_json()
    assert '"api_key"' not in serialized
    assert set(dumped) == {
        "preset",
        "model",
        "upstream_base_url",
        "api_key_masked",
        "has_api_key",
        "workspace_dir",
        "permission_mode",
    }
    with pytest.raises(ValidationError):
        ProviderSettingsView(
            preset="openai",
            model="gpt-4.1-mini",
            upstream_base_url="https://api.openai.com/v1",
            api_key="sk-secret",  # type: ignore[call-arg]
            api_key_masked="sk-****",
            has_api_key=True,
            workspace_dir="D:/work",
        )


def test_context_segment_boundaries() -> None:
    assert _segment(share_ratio=0.0).share_ratio == 0.0
    assert _segment(share_ratio=1.0).share_ratio == 1.0
    with pytest.raises(ValidationError):
        _segment(share_ratio=1.1)
    with pytest.raises(ValidationError):
        _segment(share_ratio=-0.1)
    with pytest.raises(ValidationError):
        _segment(preview="x" * 201)
    with pytest.raises(ValidationError):
        _segment(chars=-1)
    with pytest.raises(ValidationError):
        _segment(kind="bogus")


def test_cache_bust_diff_round_trip() -> None:
    diff = CacheBustDiff(
        call_index=2,
        prev_call_index=1,
        prev_cache_hit_ratio=0.8,
        curr_cache_hit_ratio=0.1,
        lcp_char_offset=1024,
        divergence_section="system",
        prev_snippet="old system prompt",
        curr_snippet="new system prompt with timestamp",
        estimated_wasted_tokens=900,
    )
    assert CacheBustDiff.model_validate_json(diff.model_dump_json()) == diff
    with pytest.raises(ValidationError):
        CacheBustDiff.model_validate({**diff.model_dump(), "curr_cache_hit_ratio": 1.5})


def test_llm_call_record_json_round_trip() -> None:
    call = _call()
    restored = LLMCallRecord.model_validate_json(call.model_dump_json())
    assert restored == call
    assert restored.cache_diff is None
    assert restored.ttft_ms == 210
    with pytest.raises(ValidationError):
        _call(call_index=0)
    with pytest.raises(ValidationError):
        _call(usage_source="fake")
    with pytest.raises(ValidationError):
        _call(protocol="grpc")


def test_health_finding_and_ws_event_round_trip() -> None:
    finding = HealthFinding(
        finding_id="finding_1",
        run_id="run_abc123",
        code="BLOAT_TOOL_OUTPUT",
        severity="warn",
        call_index=2,
        title="Large tool output",
        summary="read_file(build.log) injected 4200 chars",
        wasted_tokens=1050,
        evidence={"tool": "read_file", "chars": 4200},
    )
    event = WSEvent(
        type=WSEventType.ANALYZER_FINDINGS_UPDATED,
        ts="2026-12-16T08:12:34.567Z",
        run_id="run_abc123",
        payload={"findings": [finding.model_dump()]},
    )
    serialized = event.model_dump(mode="json")
    assert serialized["type"] == "analyzer.findings_updated"
    restored = WSEvent.model_validate_json(event.model_dump_json())
    assert restored.type == WSEventType.ANALYZER_FINDINGS_UPDATED
    assert restored.payload["findings"][0]["finding_id"] == "finding_1"


def test_all_ws_event_types_have_expected_values() -> None:
    assert {item.value for item in WSEventType} == {
        "proxy.call_started",
        "proxy.call_completed",
        "analyzer.findings_updated",
        "workbench.chunk",
        "workbench.approval_requested",
        "workbench.approval_resolved",
        "workbench.completed",
        "doctor.completed",
        "doctor.failed",
    }
    with pytest.raises(ValidationError):
        WSEvent(type="bogus", ts="2026-12-16T00:00:00Z", run_id="r")  # type: ignore[arg-type]


def test_diagnosis_report_health_score_boundaries() -> None:
    base: dict[str, object] = {
        "run_id": "run_abc123",
        "executive_summary": "Context bloat from unpruned tool outputs.",
        "root_causes": [
            DiagnosisCause(
                category="bloat",
                call_index=2,
                explanation="Tool output repeated in later turns.",
                impact_tokens=3200,
            )
        ],
        "recommendations": [
            DiagnosisAction(
                priority=1,
                title="Truncate tool output",
                concrete_change="Summarize read_file output to 60 lines.",
                expected_token_saving_pct=35.0,
            )
        ],
        "cache_audit_summary": "Cache hit ratio dropped from 0.8 to 0.1.",
        "tool_audit_summary": "read_file called 4 times with unchanged args.",
    }
    low = DiagnosisReport(health_score=0, **base)
    high = DiagnosisReport(health_score=100, **base)
    assert low.health_score == 0
    assert high.health_score == 100
    for bad_score in (-1, 101):
        with pytest.raises(ValidationError):
            DiagnosisReport(health_score=bad_score, **base)
    restored = DiagnosisReport.model_validate_json(high.model_dump_json())
    assert restored == high
    assert restored.openminion_session_id is None


def test_trace_run_detail_json_round_trip() -> None:
    call = _call()
    finding = HealthFinding(
        finding_id="finding_1",
        run_id=call.run_id,
        code="BLOAT_TOOL_OUTPUT",
        severity="warn",
        call_index=1,
        title="Large tool output",
        summary="4200 chars",
        wasted_tokens=1050,
        evidence={},
    )
    detail = TraceRunDetail(
        run_id=call.run_id,
        session_id="sess_1",
        title="Demo run",
        source="demo",
        started_at=call.ts,
        updated_at=call.ts,
        status="completed",
        call_count=1,
        input_tokens=call.input_tokens,
        output_tokens=call.output_tokens,
        cached_input_tokens=call.cached_input_tokens,
        cache_hit_ratio=call.cache_hit_ratio,
        total_estimated_cost_usd=call.estimated_cost_usd,
        finding_count=1,
        health_score=72,
        diagnosis_status="completed",
        calls=[call],
        findings=[finding],
        latest_diagnosis=None,
    )
    restored = TraceRunDetail.model_validate_json(detail.model_dump_json())
    assert restored == detail
    assert restored.calls[0].segments[0].content_hash == "0123456789ab"
    json_payload = detail.model_dump(mode="json")
    assert json_payload["calls"][0]["protocol"] == "openai_chat"


def test_workbench_and_approval_request_models() -> None:
    turn = WorkbenchTurnRequest(message="Inspect build log", run_id="run_1", thread_id="thr_1")
    assert turn.permission_mode == "ask"
    assert turn.resume is False
    assert turn.run_id == "run_1"
    assert turn.thread_id == "thr_1"
    assert turn.session_id is None
    with pytest.raises(ValidationError):
        WorkbenchTurnRequest(message="")
    with pytest.raises(ValidationError):
        WorkbenchTurnRequest(message="x", permission_mode="yolo")

    assert ApprovalDecisionRequest(decision="allow_once").decision == "allow_once"
    assert ApprovalDecisionRequest(decision="deny").decision == "deny"
    with pytest.raises(ValidationError):
        ApprovalDecisionRequest(decision="always")  # type: ignore[arg-type]

    assert DiagnoseRequest().export_patch is False
    assert DiagnoseRequest(export_patch=True).export_patch is True

    create_req = CreateRunRequest()
    assert create_req.title == "New Session"
    health = HealthResponse(version="0.1.0", openminion_version="0.1.27", proxy_port=8787)
    assert health.status == "ok"
    turn_resp = WorkbenchTurnResponse(turn_id="turn_1", run_id="run_1", session_id="sess_1")
    assert turn_resp.status == "accepted"
    settings_resp = SettingsResponse(
        settings=ProviderSettingsView(
            preset="deepseek",
            model="deepseek-chat",
            upstream_base_url="https://api.deepseek.com/v1",
            api_key_masked="sk-****1234",
            has_api_key=True,
            workspace_dir="D:/work",
        ),
        presets=list(PROVIDER_PRESETS.values()),
    )
    assert len(settings_resp.presets) == 8
