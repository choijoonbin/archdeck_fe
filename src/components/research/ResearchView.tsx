import React, { useEffect, useState } from "react";
import { ApiError, request } from "../../services/apiClient";
import { useLearning } from "../../context/LearningContext";
import { CandidateReview } from "../CandidateReview";
import { PolicyEditor, defaultPolicy } from "./PolicyEditor";
import { ResearchOperationsPanel } from "./ResearchOperationsPanel";
import { ProviderStatusPanel } from "./ProviderStatusPanel";
import { useResearchResource } from "./useResearchResource";
import "../studio/authoring.css";
const statusName: Record<string, string> = {
  queued: "대기",
  running: "실행 중",
  needs_review: "검토 대기",
  held: "보류",
  failed: "실패",
  completed: "완료",
  succeeded: "완료",
  cancelled: "취소",
  published: "게시됨",
  reject: "반려",
  request_changes: "수정 요청",
};
const reasonName: Record<string, string> = {
  agent_not_configured: "Agent 연결 설정이 필요합니다.",
  hard_token_limit_required_for_money_budget:
    "금액 예약 상한에는 네이티브 토큰 상한이 필요합니다. 정책과 제공자 지원 기능을 확인해 주세요.",
  provider_hard_token_limit_unsupported:
    "선택한 제공자는 정책에서 요구한 네이티브 토큰 상한을 지원하지 않아 호출하지 않았습니다.",
  live_provider_disabled: "모델 실행이 비활성 상태입니다.",
  daily_run_budget_exhausted: "일별 실행 예약 상한에 도달했습니다.",
  daily_token_budget_exhausted: "일별 토큰 예약 상한에 도달했습니다.",
  daily_cost_budget_exhausted: "일별 금액 예약 상한에 도달했습니다.",
  research_paused: "신규 실행이 일시 중지돼 있습니다.",
  research_queue_full: "전체 대기·실행 상한에 도달했습니다.",
  queue_capacity_exceeded: "전체 대기·실행 상한에 도달했습니다.",
  worker_unavailable: "작업 서버에 연결하지 못했습니다.",
  run_failed: "수집 또는 모델 처리를 완료하지 못했습니다.",
};
const date = (value: any) => {
  const parsed = new Date(value);
  return value && !Number.isNaN(parsed.getTime())
    ? parsed.toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })
    : "미확인";
};
function SourceReview({ onChanged }: { onChanged: () => Promise<void> }) {
  const [url, setUrl] = useState(""),
    [reason, setReason] = useState(""),
    [confirmed, setConfirmed] = useState(false),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <details className="surface">
      <summary>변경된 근거의 관련 콘텐츠 재검토</summary>
      <form
        className="form-grid"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!confirmed) return;
          setBusy(true);
          setMessage("");
          try {
            const affected = await request<any[]>(
              "/admin/sources/review-required",
              { method: "POST", body: JSON.stringify({ url, reason }) },
            );
            setMessage(
              `${Array.isArray(affected) ? affected.length : 0}개 콘텐츠에 재검토 상태를 기록했습니다.`,
            );
            setConfirmed(false);
            await onChanged();
          } catch (error) {
            setMessage(
              error instanceof ApiError && error.fields.length
                ? error.fields
                    .map((field) => `${field.path}: ${field.message}`)
                    .join(" · ")
                : (error as Error).message,
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <p>
          원문이 바뀌거나 근거에 오류가 있으면 연결된 게시물에 재검토 표시와
          변경 이력을 남깁니다.
        </p>
        <label>
          변경된 출처 URL
          <input
            type="url"
            required
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              setConfirmed(false);
            }}
          />
        </label>
        <label>
          근거 변경 사유
          <textarea
            required
            maxLength={4000}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setConfirmed(false);
            }}
          />
        </label>
        <label className="setting-toggle">
          <span>이 출처에 연결된 게시물의 재검토를 요청합니다.</span>
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
          />
        </label>
        <button disabled={busy || !confirmed || !reason.trim()}>
          관련 콘텐츠 재검토 표시
        </button>
        <p role="status">{message}</p>
      </form>
    </details>
  );
}
export function ResearchView() {
  const {
    topics,
    refresh: refreshContent,
    route,
    navigate,
    setRouteQuery,
  } = useLearning();
  const policyData = useResearchResource<any[]>("/research/policies", []),
    runData = useResearchResource<any[]>("/research/runs", []),
    candidateData = useResearchResource<any[]>("/research/candidates", []);
  const policies = Array.isArray(policyData.value) ? policyData.value : [],
    runs = Array.isArray(runData.value) ? runData.value : [],
    candidates = Array.isArray(candidateData.value) ? candidateData.value : [];
  const [policy, setPolicy] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [editorOpen, setEditorOpen] = useState(false),
    [config, setConfig] = useState(() =>
      JSON.stringify(defaultPolicy(), null, 2),
    ),
    [target, setTarget] = useState("");
  const [history, setHistory] = useState<any[]>([]),
    [historyMessage, setHistoryMessage] = useState("");
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState !== "hidden") {
        runData.refresh();
        candidateData.refresh();
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [runData.refresh, candidateData.refresh]);
  const refresh = async () => {
    await Promise.all([
      runData.refresh(),
      candidateData.refresh(),
      policyData.refresh(),
    ]);
  };
  const act = async (path: string, body: unknown) => {
    setBusy(true);
    setMessage("");
    try {
      await request(path, {
        method: "POST",
        headers: { "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify(body),
      });
      setMessage(
        path.endsWith("/cancel")
          ? "취소를 요청했습니다. 이미 진행 중인 외부 요청은 제한 시간 후 정리될 수 있습니다."
          : "실행을 요청했습니다. 완료 후에도 검토와 게시가 필요합니다.",
      );
      await refresh();
    } catch (error) {
      setMessage(
        error instanceof ApiError
          ? reasonName[error.code] || error.message
          : (error as Error).message,
      );
    } finally {
      setBusy(false);
    }
  };
  const selected = policies.find((item) => item.id === policy);
  const visibleRuns = runs.filter(
    (run) =>
      (!route.params.status || run.status === route.params.status) &&
      (!route.id || run.id === route.id),
  );
  const chosenCandidate = route.params.candidate;
  const visibleCandidates = chosenCandidate
    ? candidates.filter((item) => item.id === chosenCandidate)
    : candidates;
  return (
    <section>
      <div className="page-title">
        <span className="eyebrow">RESEARCH OPERATIONS</span>
        <h1>리서치 에이전트</h1>
        <p>
          허용 출처의 자료를 후보로 정리하고 근거를 검토한 뒤 게시합니다. 실행
          완료와 게시 완료를 구분하세요.
        </p>
      </div>
      {[policyData.error, runData.error, candidateData.error].filter(Boolean)
        .length > 0 && (
        <div role="alert">
          <p>
            일부 운영 정보를 불러오지 못했습니다. 정상 조회된 정보는 계속 볼 수
            있습니다.
          </p>
          <button onClick={refresh}>운영 정보 다시 시도</button>
        </div>
      )}
      <p role="status">{message}</p>
      <div className="surface toolbar">
        <label>
          수집 정책
          <select
            aria-label="수집 정책"
            value={policy}
            onChange={(e) => {
              setPolicy(e.target.value);
              setHistory([]);
            }}
          >
            <option value="">정책 선택</option>
            {policies.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name || item.domainId} · v{item.version ?? "?"}
              </option>
            ))}
          </select>
        </label>
        <button
          className="primary-button"
          disabled={busy || !policy}
          onClick={() => act("/research/runs", { policyId: policy })}
        >
          수동 실행
        </button>
        <button
          disabled={busy || !selected}
          onClick={() => {
            if (selected) {
              setConfig(JSON.stringify(selected, null, 2));
              setTarget(selected.targetContentId || "");
              setEditorOpen(true);
            }
          }}
        >
          선택한 정책 편집
        </button>
        <button
          disabled={busy}
          onClick={() => {
            setConfig(JSON.stringify(defaultPolicy(), null, 2));
            setTarget("");
            setEditorOpen(true);
          }}
        >
          새 정책 작성
        </button>
        <span className="muted">
          자동 게시 없음 · 실행별/일별 예약 상한 적용
        </span>
      </div>
      {selected && (
        <div className="policy-warning">
          <p>
            {selected.targetContentId
              ? `기존 토픽 개정 · 기준 v${selected.targetBaseLockVersion ?? "실행 시 고정"}`
              : "새 인사이트 수집 정책"}{" "}
            · 출처 {selected.sources?.length || 0}개 · 자료 최대{" "}
            {selected.maxDocuments ?? 5}개 · 최근 {selected.lookbackDays ?? 14}
            일 · 반복 {selected.scheduleEnabled ? "사용" : "중지"}
          </p>
          {selected.lastScheduleError && (
            <p>
              최근 예약 보류:{" "}
              {reasonName[selected.lastScheduleError] ||
                "운영 상한이나 연결 상태를 확인해 주세요."}{" "}
              · {date(selected.lastScheduleCheckedAt)}
            </p>
          )}
          <button
            onClick={async () => {
              try {
                const data = await request<any[]>(
                  `/research/policies/${selected.id}/history`,
                );
                setHistory(Array.isArray(data) ? data : []);
                setHistoryMessage("");
              } catch (error) {
                setHistoryMessage((error as Error).message);
              }
            }}
          >
            정책 변경 이력 읽기
          </button>
          {historyMessage && <p>{historyMessage}</p>}
          {history.length > 0 && (
            <details>
              <summary>정책 버전 {history.length}개</summary>
              {history.map((item) => (
                <div key={item.version}>
                  <h3>
                    v{item.version} · {date(item.created_at || item.createdAt)}
                  </h3>
                  <pre>{JSON.stringify(item.payload, null, 2)}</pre>
                </div>
              ))}
            </details>
          )}
        </div>
      )}
      <details
        className="surface"
        open={editorOpen}
        onToggle={(event) => setEditorOpen(event.currentTarget.open)}
      >
        <summary>분야·출처·규칙 편집</summary>
        <PolicyEditor
          config={config}
          setConfig={setConfig}
          target={target}
          setTarget={setTarget}
          topics={topics}
          busy={busy}
          setBusy={setBusy}
          onSaved={async (value) => {
            await policyData.refresh();
            setPolicy(value.id);
          }}
        />
      </details>
      <ProviderStatusPanel />
      <ResearchOperationsPanel />
      <div className="section-heading">
        <h2>실행 이력</h2>
        <label>
          실행 상태
          <select
            value={route.params.status || ""}
            onChange={(event) => setRouteQuery({ status: event.target.value })}
          >
            <option value="">모든 상태</option>
            {[
              "queued",
              "running",
              "needs_review",
              "held",
              "failed",
              "cancelled",
            ].map((value) => (
              <option key={value} value={value}>
                {statusName[value]}
              </option>
            ))}
          </select>
        </label>
        {route.id && (
          <button onClick={() => navigate("research", "", { ...route.params })}>
            모든 실행 보기
          </button>
        )}
      </div>
      {runData.loading ? (
        <p>실행 이력을 불러오는 중입니다.</p>
      ) : !visibleRuns.length && !runData.error ? (
        <div className="empty-state">조건에 맞는 실행 이력이 없습니다.</div>
      ) : (
        visibleRuns.map((run) => {
          const usage = run.result?.usage || {},
            discarded =
              run.result?.discarded || run.result?.discarded_documents || [];
          return (
            <article
              className="run-card"
              key={run.id}
              aria-label={`실행 ${run.id.slice(0, 8)}`}
            >
              <h3>
                <button
                  onClick={() =>
                    navigate("research", run.id, { ...route.params })
                  }
                >
                  실행 {run.id.slice(0, 8)}
                </button>{" "}
                · {statusName[run.status] || "상태 확인 필요"}
              </h3>
              <p>
                정책{" "}
                {policies.find((item) => item.id === run.policyId)?.name ||
                  run.policyId}{" "}
                · 생성 {date(run.createdAt)} (한국 시간)
              </p>
              <p>
                {run.error
                  ? reasonName[run.error] ||
                    "실행을 완료하지 못했습니다. 연결과 운영 상한을 확인하고 새 실행 여부를 판단하세요."
                  : run.result?.status === "held"
                    ? "자료 또는 근거 검증 때문에 보류됐습니다."
                    : run.status === "queued"
                      ? "실행 슬롯을 기다리는 중입니다."
                      : run.status === "running"
                        ? "수집과 모델 처리를 진행 중입니다."
                        : run.result?.status === "needs_review"
                          ? "후보가 생성됐습니다. 근거를 검토하고 게시 여부를 결정하세요."
                          : "기록된 결과를 확인하세요."}
              </p>
              <dl className="metadata-grid">
                <div>
                  <dt>수집 근거</dt>
                  <dd>{run.result?.documents?.length ?? "미확인"}개</dd>
                </div>
                <div>
                  <dt>제외 자료</dt>
                  <dd>
                    {Array.isArray(discarded) ? discarded.length : "미확인"}개
                  </dd>
                </div>
                <div>
                  <dt>모델 시도 예약</dt>
                  <dd>{usage.modelAttemptsReserved ?? "미확인"}회</dd>
                </div>
                <div>
                  <dt>입력 / 출력 토큰</dt>
                  <dd>
                    {usage.tokens?.input_tokens ??
                      usage.inputTokens ??
                      usage.input_tokens ??
                      "미확인"}{" "}
                    /{" "}
                    {usage.tokens?.output_tokens ??
                      usage.outputTokens ??
                      usage.output_tokens ??
                      "미확인"}
                  </dd>
                </div>
                <div>
                  <dt>비용</dt>
                  <dd>
                    {usage.costStatus === "not_priced"
                      ? "단가 미확인"
                      : usage.costStatus === "estimated_not_billed"
                        ? "추정액 · 청구 미확정"
                        : "확정 금액 미확인"}
                  </dd>
                </div>
              </dl>
              {Array.isArray(run.result?.stages) && (
                <p>완료 단계: {run.result.stages.join(" → ")}</p>
              )}
              <div className="toolbar">
                {["queued", "running"].includes(run.status) && (
                  <button
                    disabled={busy}
                    onClick={() => act(`/research/runs/${run.id}/cancel`, {})}
                  >
                    실행 {run.id.slice(0, 8)} 취소
                  </button>
                )}
                {["failed", "held", "cancelled"].includes(run.status) && (
                  <button
                    disabled={busy}
                    onClick={() => {
                      if (
                        confirm(
                          "현재 정책의 새 실행으로 재시도합니다. 추가 요청과 비용이 발생할 수 있습니다. 계속할까요?",
                        )
                      )
                        act("/research/runs", { policyId: run.policyId });
                    }}
                  >
                    새 실행으로 재시도
                  </button>
                )}
              </div>
              {candidates
                .filter((candidate) => candidate.runId === run.id)
                .map((candidate) => (
                  <p key={candidate.id}>
                    <button
                      onClick={() => setRouteQuery({ candidate: candidate.id })}
                    >
                      후보 검토: {candidate.title}
                    </button>
                  </p>
                ))}
            </article>
          );
        })
      )}
      <h2>지식 검토함</h2>
      {chosenCandidate && (
        <button onClick={() => setRouteQuery({ candidate: "" })}>
          모든 후보 보기
        </button>
      )}
      {candidateData.loading ? (
        <p>후보를 불러오는 중입니다.</p>
      ) : !visibleCandidates.length && !candidateData.error ? (
        <div className="empty-state">
          실행 후 생성된 후보가 이곳에 표시됩니다.
        </div>
      ) : (
        visibleCandidates.map((candidate) => (
          <CandidateReview
            key={candidate.id}
            candidate={candidate}
            topics={topics}
            refresh={async () => {
              await candidateData.refresh();
              await refreshContent();
            }}
          />
        ))
      )}
      <SourceReview onChanged={refreshContent} />
    </section>
  );
}
