import React, { useMemo, useState } from "react";
import { ApiError, request } from "../../services/apiClient";
import type { Topic } from "../../types";
export const defaultPolicy = () => ({
  name: "",
  domainId: "identity-security",
  lookbackDays: 14,
  maxDocuments: 5,
  maxInputCharacters: 10000,
  sources: [],
  scheduleEnabled: false,
  intervalMinutes: 1440,
  executionBudget: {
    maxModelAttempts: 2,
    maxOutputTokens: 4000,
    maxTotalTokens: 200000,
    requireHardTokenLimit: false,
  },
});
export function PolicyEditor({
  config,
  setConfig,
  target,
  setTarget,
  topics,
  onSaved,
  busy,
  setBusy,
}: {
  config: string;
  setConfig: (value: string) => void;
  target: string;
  setTarget: (value: string) => void;
  topics: Topic[];
  onSaved: (value: any) => Promise<void>;
  busy: boolean;
  setBusy: (value: boolean) => void;
}) {
  const [message, setMessage] = useState(""),
    [fields, setFields] = useState<{ path: string; message: string }[]>([]);
  const parsed = useMemo(() => {
    try {
      const value = JSON.parse(config);
      return value && typeof value === "object" && !Array.isArray(value)
        ? value
        : null;
    } catch {
      return null;
    }
  }, [config]);
  const edit = (key: string, value: any) => {
    if (parsed) {
      setConfig(JSON.stringify({ ...parsed, [key]: value }, null, 2));
      setFields([]);
    }
  };
  return (
    <div className="form-grid">
      {parsed && (
        <>
          <div className="editor-fields">
            <label>
              정책 이름
              <input
                value={parsed.name || ""}
                onChange={(e) => edit("name", e.target.value)}
              />
            </label>
            <label>
              분야 ID
              <input
                value={parsed.domainId || ""}
                onChange={(e) => edit("domainId", e.target.value)}
              />
            </label>
            {[
              ["lookbackDays", "관찰 기간 (일)", 1, 365],
              ["maxDocuments", "자료 상한", 1, 50],
              ["maxInputCharacters", "입력 문자 상한", 100, 100000],
            ].map(([key, label, min, max]) => (
              <label key={String(key)}>
                {label}
                <input
                  type="number"
                  min={Number(min)}
                  max={Number(max)}
                  value={parsed[key] ?? (defaultPolicy() as any)[key]}
                  onChange={(e) => edit(String(key), Number(e.target.value))}
                />
              </label>
            ))}
          </div>
          <fieldset className="editor-section">
            <legend>허용 출처</legend>
            {(Array.isArray(parsed.sources) ? parsed.sources : []).map(
              (source: any, index: number) => (
                <div className="editor-array-item" key={index}>
                  <div className="editor-fields">
                    {[
                      ["host", "정확한 호스트"],
                      ["publisher_group", "발행처 그룹"],
                      ["feed_url", "HTTPS RSS/Atom URL"],
                    ].map(([key, label]) => (
                      <label key={key}>
                        {label} {index + 1}
                        <input
                          value={source?.[key] || ""}
                          onChange={(e) =>
                            edit(
                              "sources",
                              parsed.sources.map((value: any, i: number) =>
                                i === index
                                  ? { ...value, [key]: e.target.value }
                                  : value,
                              ),
                            )
                          }
                        />
                      </label>
                    ))}
                  </div>
                  <label className="setting-toggle">
                    <span>출처 {index + 1}의 재사용 조건을 확인했습니다.</span>
                    <input
                      type="checkbox"
                      checked={source?.reuse_allowed === true}
                      onChange={(e) =>
                        edit(
                          "sources",
                          parsed.sources.map((value: any, i: number) =>
                            i === index
                              ? { ...value, reuse_allowed: e.target.checked }
                              : value,
                          ),
                        )
                      }
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      edit(
                        "sources",
                        parsed.sources.filter(
                          (_: any, i: number) => i !== index,
                        ),
                      )
                    }
                  >
                    출처 {index + 1} 삭제
                  </button>
                </div>
              ),
            )}
            <button
              type="button"
              onClick={() =>
                edit("sources", [
                  ...(Array.isArray(parsed.sources) ? parsed.sources : []),
                  {
                    host: "",
                    publisher_group: "",
                    feed_url: "",
                    reuse_allowed: false,
                  },
                ])
              }
            >
              허용 출처 추가
            </button>
            <p className="muted">
              호스트 허용과 robots 허용은 재사용 권한 확인을 대신하지 않습니다.
            </p>
          </fieldset>
          <fieldset className="editor-section">
            <legend>실행별 상한</legend>
            <label className="setting-toggle">
              <span>네이티브 토큰 상한 필수</span>
              <input
                type="checkbox"
                checked={parsed.executionBudget?.requireHardTokenLimit === true}
                onChange={(event) =>
                  edit("executionBudget", {
                    ...defaultPolicy().executionBudget,
                    ...parsed.executionBudget,
                    requireHardTokenLimit: event.target.checked,
                  })
                }
              />
            </label>
            <p className="muted">
              토큰 예약량은 확정 청구 상한이 아닙니다. 네이티브 토큰 상한이
              필수이면 지원하지 않는 제공자는 호출 전에 거절됩니다. Kiro CLI는
              응답 크기·시간·요청 횟수로 제어하며 네이티브 토큰 상한은 제공하지
              않습니다.
            </p>
            <div className="editor-fields">
              {[
                ["maxModelAttempts", "모델 요청 예약 상한", 1, 2],
                ["maxOutputTokens", "응답 토큰 상한", 128, 16000],
                ["maxTotalTokens", "전체 토큰 예약 상한", 1024, 1000000],
              ].map(([key, label, min, max]) => (
                <label key={String(key)}>
                  {label}
                  <input
                    type="number"
                    min={Number(min)}
                    max={Number(max)}
                    value={
                      parsed.executionBudget?.[key] ??
                      (defaultPolicy().executionBudget as any)[key]
                    }
                    onChange={(e) =>
                      edit("executionBudget", {
                        ...defaultPolicy().executionBudget,
                        ...parsed.executionBudget,
                        [key]: Number(e.target.value),
                      })
                    }
                  />
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="editor-section">
            <legend>반복 실행</legend>
            <label className="setting-toggle">
              <span>이 정책의 반복 실행 사용</span>
              <input
                type="checkbox"
                checked={parsed.scheduleEnabled === true}
                onChange={(e) => edit("scheduleEnabled", e.target.checked)}
              />
            </label>
            <label>
              실행 간격 (분)
              <input
                type="number"
                min={15}
                max={10080}
                value={parsed.intervalMinutes ?? 1440}
                onChange={(e) =>
                  edit("intervalMinutes", Number(e.target.value))
                }
              />
            </label>
            <p className="policy-warning">
              반복 실행은 실제 모델 연결·예산·중지와 복구를 검증한 뒤
              사용하세요. 정책 저장이 곧 게시 승인을 의미하지 않습니다.
            </p>
          </fieldset>
        </>
      )}
      <label>
        정책 JSON
        <textarea
          rows={8}
          aria-label="정책 JSON"
          value={config}
          spellCheck={false}
          onChange={(e) => {
            setConfig(e.target.value);
            setFields([]);
          }}
        />
      </label>
      <label>
        수집 결과의 대상
        <select
          aria-label="수집 결과의 대상"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
        >
          <option value="">신규 인사이트</option>
          {topics.map((topic) => (
            <option key={topic.id} value={topic.id}>
              {topic.title} 개정 · v{topic.lockVersion ?? "?"}
            </option>
          ))}
        </select>
      </label>
      {target && (
        <p>
          기존 토픽 개정 · 기준 v
          {topics.find((item) => item.id === target)?.lockVersion ??
            "확인 필요"}
          . 실행 시 원본을 고정하며 게시 전에 차이를 검토합니다.
        </p>
      )}
      {fields.length > 0 && (
        <ul role="alert">
          {fields.map((field, i) => (
            <li key={i}>
              {field.path}: {field.message}
            </li>
          ))}
        </ul>
      )}
      <button
        disabled={busy}
        onClick={async () => {
          if (!parsed) {
            setMessage("정책 JSON을 확인해 주세요.");
            return;
          }
          setBusy(true);
          setMessage("");
          setFields([]);
          try {
            const value = {
              ...defaultPolicy(),
              ...parsed,
              executionBudget: {
                ...defaultPolicy().executionBudget,
                ...parsed.executionBudget,
              },
            };
            delete value.targetContentId;
            delete value.targetBaseLockVersion;
            if (target) {
              const topic = topics.find((item) => item.id === target);
              if (topic?.lockVersion === undefined)
                throw new Error("대상 토픽의 버전을 확인해 주세요.");
              value.targetContentId = target;
              value.targetBaseLockVersion = topic.lockVersion;
            }
            const saved = await request("/research/policies", {
              method: "POST",
              body: JSON.stringify(value),
            });
            setConfig(JSON.stringify(saved, null, 2));
            setMessage("정책을 저장했습니다.");
            await onSaved(saved);
          } catch (error) {
            if (error instanceof ApiError) {
              setFields(error.fields);
              setMessage(
                error.status === 409
                  ? "정책이 변경되었습니다. 최신 정책을 다시 읽어 변경을 대조하세요. 입력한 내용은 보존됩니다."
                  : error.message,
              );
            } else setMessage((error as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        정책 저장
      </button>
      <p role="status">{message}</p>
    </div>
  );
}
