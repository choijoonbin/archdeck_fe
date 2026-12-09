import React from "react";
import { useResearchResource } from "./useResearchResource";
type ProviderState = {
  id: string;
  label: string;
  selected: boolean;
  configured: boolean;
  liveEnabled: boolean;
  capabilities?: string[] | Record<string, unknown>;
  modelSelection?: string;
  verificationStatus?: string;
  lastVerifiedAt?: string | null;
  usageStatus?: string;
};
const capabilityNames: Record<string, string> = {
  responses: "Responses 요청",
  transport: "호출 방식",
  output_limit: "출력 상한",
  usage_reporting: "사용량 보고",
  structured_outputs: "구조화 출력",
  structured_output: "구조화 출력",
  json_schema: "JSON Schema",
  usage: "토큰 사용량",
  token_usage: "토큰 사용량",
  cancellation: "취소 확인",
  streaming: "스트리밍",
};
export function ProviderStatusPanel() {
  const data = useResearchResource<{
    selectedProvider?: string;
    connectionStatus?: string;
    providers: ProviderState[];
    externalCalls?: number;
  } | null>("/research/providers", null);
  const providers = Array.isArray(data.value?.providers)
    ? data.value.providers
    : [];
  return (
    <details className="surface">
      <summary>모델 제공자와 연결 상태</summary>
      <p>
        서버가 선택한 제공자와 지원 기능을 확인합니다. 설정됨·실행 허용·실제
        연결 검증은 서로 다른 상태입니다. 키와 서비스 주소는 이 화면에서
        입력하거나 표시하지 않습니다.
      </p>
      {data.error ? (
        <div role="alert">
          <p>제공자 상태를 읽지 못했습니다.</p>
          <button onClick={data.refresh}>제공자 상태 다시 읽기</button>
        </div>
      ) : data.loading ? (
        <p>제공자 상태를 불러오는 중입니다.</p>
      ) : providers.length === 0 ? (
        <p>
          {data.value?.connectionStatus === "unavailable"
            ? "Agent의 제공자 상태에 연결할 수 없습니다. 서버 설정과 내부 연결을 확인해 주세요."
            : "등록된 제공자 상태가 없습니다."}
        </p>
      ) : (
        providers.map((provider) => {
          const capabilities = Array.isArray(provider.capabilities)
            ? provider.capabilities
            : Object.entries(provider.capabilities || {})
                .filter(([, value]) => value)
                .map(
                  ([key, value]) =>
                    `${capabilityNames[key] || key}: ${({ responses_http: "Responses HTTP", local_cli: "로컬 Headless CLI", native_schema: "요청 Schema 검증", validated_json: "응답 JSON 검증", native_tokens: "토큰 상한", local_response_bytes: "응답 크기 상한", response_tokens: "응답 토큰 기록", optional_response_tokens: "선택적 토큰 보고 · 미보고 가능", not_reported: "미보고", bounded_io: "제한 시간 후 확인", terminate_process: "프로세스 중지" } as Record<string, string>)[String(value)] || (value === true ? "지원" : "확인 필요")}`,
                );
          return (
            <article className="run-card" key={provider.id}>
              <h3>
                {provider.label || provider.id}
                {provider.selected ? " · 현재 선택" : ""}
              </h3>
              <dl className="metadata-grid">
                <div>
                  <dt>서버 설정</dt>
                  <dd>{provider.configured ? "설정됨" : "설정 필요"}</dd>
                </div>
                <div>
                  <dt>라이브 실행</dt>
                  <dd>{provider.liveEnabled ? "허용됨" : "비활성"}</dd>
                </div>
                <div>
                  <dt>응답 확인 상태</dt>
                  <dd>
                    {provider.verificationStatus === "adapter_response_verified"
                      ? "어댑터 응답 확인 · 배포 검증은 별도"
                      : provider.verificationStatus === "verified"
                        ? "서버 검증 기록 있음"
                        : provider.verificationStatus === "deferred"
                          ? "유예됨"
                          : "미확인"}
                  </dd>
                </div>
                <div>
                  <dt>최근 응답 확인</dt>
                  <dd>
                    {["verified", "adapter_response_verified"].includes(
                      provider.verificationStatus || "",
                    ) && provider.lastVerifiedAt
                      ? provider.lastVerifiedAt
                      : "기록 없음"}
                  </dd>
                </div>
                <div>
                  <dt>사용량 집계</dt>
                  <dd>
                    {[
                      "reported",
                      "supported",
                      "provider_reported",
                      "response_tokens",
                    ].includes(provider.usageStatus || "")
                      ? "응답 사용량 기록 지원"
                      : "미확인 응답은 사용량을 추정하지 않음"}
                  </dd>
                </div>
              </dl>
              <p>
                지원 기능:{" "}
                {capabilities.length
                  ? capabilities
                      .map((value) => capabilityNames[value] || value)
                      .join(" · ")
                  : "확인 필요"}
              </p>
              {provider.modelSelection === "provider_managed" && (
                <p>모델 선택: 제공자 관리 · 모델 재정의는 지원하지 않습니다.</p>
              )}
              {provider.id === "kiro" && (
                <p className="policy-warning">
                  Kiro는 API 키를 사용하는 Headless CLI 연결입니다. 직접 HTTP
                  호출이나 네이티브 토큰 상한을 제공하지 않습니다. 로컬 응답
                  크기·시간·요청 횟수 제한과 실제 사용량·청구 금액은 다릅니다.
                </p>
              )}
              <p className="muted">
                지원 기능은 어댑터 구현 기준이며 배포 환경의 전체 검증을 뜻하지
                않습니다. 모델·배포 선택과 키는 서버에서 관리하며, 미보고
                사용량을 무료나 0원으로 계산하지 않습니다.
              </p>
            </article>
          );
        })
      )}
      <button onClick={data.refresh}>모델 상태 새로 읽기</button>
    </details>
  );
}
