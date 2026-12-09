import React, { useEffect, useState } from "react";
import { ApiError, request } from "../../services/apiClient";
import { useResearchResource } from "./useResearchResource";
type Controls = {
  version?: number;
  paused: boolean;
  maxQueue: number;
  maxConcurrent: number;
  dailyMaxRuns: number;
  dailyMaxTokens: number;
  dailyMaxCostMicrounits: number | null;
  inputPricePerMillionMicrounits: number | null;
  outputPricePerMillionMicrounits: number | null;
  currency: string;
  retentionDays: number;
};
export function ResearchOperationsPanel() {
  const data = useResearchResource<any>("/research/operations", null);
  const [controls, setControls] = useState<Controls | null>(null),
    [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  useEffect(() => {
    if (data.value?.controls && !dirty) setControls(data.value.controls);
  }, [data.value, dirty]);
  const edit = (key: string, value: any) => {
    if (controls) {
      setControls({ ...controls, [key]: value });
      setDirty(true);
      setMessage("");
    }
  };
  return (
    <details className="surface">
      <summary>운영 상한과 예산</summary>
      {data.error && (
        <p role="alert">
          {data.error}
          <button onClick={data.refresh}>다시 시도</button>
        </p>
      )}
      {data.loading ? (
        <p>운영 설정을 불러오는 중입니다.</p>
      ) : !controls ? (
        <p>운영 설정 응답을 확인할 수 없습니다.</p>
      ) : (
        <>
          <p>
            일별 예약은 {data.value?.day || "서버 기준일"} 기준입니다. 예약량은
            실제 사용량과 다르며, 금액은 청구 확정값이 아닙니다.
          </p>
          <dl className="metadata-grid">
            <div>
              <dt>예약 실행</dt>
              <dd>{data.value?.budget?.reserved_runs ?? "미확인"}</dd>
            </div>
            <div>
              <dt>예약 토큰</dt>
              <dd>{data.value?.budget?.reserved_tokens ?? "미확인"}</dd>
            </div>
            <div>
              <dt>실제 입력 / 출력 토큰</dt>
              <dd>
                {data.value?.budget?.actual_input_tokens ?? "미확인"} /{" "}
                {data.value?.budget?.actual_output_tokens ?? "미확인"}
              </dd>
            </div>
            <div>
              <dt>예약 금액</dt>
              <dd>
                {data.value?.budget?.reserved_cost_microunits == null
                  ? "단가 미확인"
                  : `${data.value.budget.reserved_cost_microunits / 1000000} ${controls.currency}`}
              </dd>
            </div>
          </dl>
          <p className="muted">
            보존 기간이 지난 종료 실행{" "}
            {data.value?.retentionPreview?.completed_runs_due ?? "미확인"}개 ·
            삭제 전 별도 보관이 필요하며 자동으로 삭제하지 않습니다.
          </p>
          <form
            className="form-grid"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setMessage("");
              try {
                await request("/research/operations", {
                  method: "POST",
                  body: JSON.stringify(controls),
                });
                setDirty(false);
                setMessage("운영 상한을 저장했습니다.");
                await data.refresh();
              } catch (error) {
                setMessage(
                  error instanceof ApiError && error.status === 409
                    ? "다른 운영자가 설정을 변경했습니다. 최신 설정을 불러와 다시 확인해 주세요."
                    : error instanceof ApiError && error.fields.length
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
            <label className="setting-toggle">
              <span>신규 실행과 예약 일시 중지</span>
              <input
                type="checkbox"
                checked={controls.paused}
                onChange={(e) => edit("paused", e.target.checked)}
              />
            </label>
            <div className="editor-fields">
              {[
                ["maxQueue", "전체 대기·실행 상한", 1, 100],
                ["maxConcurrent", "동시 실행 상한", 1, 10],
                ["dailyMaxRuns", "일별 실행 예약 상한", 1, 1000],
                ["dailyMaxTokens", "일별 토큰 예약 상한", 1024, 100000000],
                ["retentionDays", "원장 보존 기간 (일)", 1, 3650],
              ].map(([key, label, min, max]) => (
                <label key={String(key)}>
                  {label}
                  <input
                    type="number"
                    min={Number(min)}
                    max={Number(max)}
                    required
                    value={(controls as any)[key] ?? ""}
                    onChange={(e) => edit(String(key), Number(e.target.value))}
                  />
                </label>
              ))}
            </div>
            <fieldset className="editor-section">
              <legend>선택적 금액 상한 · 1단위 = 통화 1/1,000,000</legend>
              <p>
                계약 단가와 통화를 확인한 뒤 입력하세요. 빈 값은 미확인이며
                0원으로 계산하지 않습니다.
              </p>
              <div className="editor-fields">
                <label>
                  통화
                  <input
                    value={controls.currency || "USD"}
                    readOnly
                    aria-label="통화 (USD)"
                  />
                </label>
                {[
                  ["dailyMaxCostMicrounits", "일별 예약 금액 상한"],
                  ["inputPricePerMillionMicrounits", "입력 백만 토큰 단가"],
                  ["outputPricePerMillionMicrounits", "출력 백만 토큰 단가"],
                ].map(([key, label]) => (
                  <label key={key}>
                    {label}
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={(controls as any)[key] ?? ""}
                      onChange={(e) =>
                        edit(
                          key,
                          e.target.value === "" ? null : Number(e.target.value),
                        )
                      }
                    />
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="toolbar">
              <button disabled={busy || !dirty}>운영 상한 저장</button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setDirty(false);
                  data.refresh();
                }}
              >
                최신 운영 설정 다시 읽기
              </button>
            </div>
            <p role="status">{message}</p>
          </form>
        </>
      )}
    </details>
  );
}
