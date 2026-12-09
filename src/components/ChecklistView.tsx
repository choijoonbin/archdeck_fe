import React, { useEffect, useState, useRef } from "react";
import { useLearning } from "../context/LearningContext";
import { ChecklistItem, ChecklistRecord } from "../types";
import { ContentProvenance } from "./common/ContentProvenance";
import { CodeBlock } from "./common/CodeBlock";
const localTime = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
function RecordEditor({ item }: { item: ChecklistItem }) {
  const { checklistRecords, saveChecklistRecord } = useLearning();
  const existing = checklistRecords?.[item.id];
  const [target, setTarget] = useState(existing?.target || ""),
    [result, setResult] = useState<ChecklistRecord["result"]>(
      existing?.result || "unverified",
    ),
    [note, setNote] = useState(existing?.note || ""),
    [checkedAt, setCheckedAt] = useState(
      existing?.checkedAt
        ? localTime(existing.checkedAt)
        : localTime(new Date().toISOString()),
    ),
    [message, setMessage] = useState("");
  const baseline = useRef<ChecklistRecord | null>(existing || null),
    editing = useRef(false);
  const signature = (v?: ChecklistRecord | null) =>
    JSON.stringify([v?.target, v?.checkedAt, v?.result, v?.note]);
  const loadExisting = () => {
    setTarget(existing?.target || "");
    setResult(existing?.result || "unverified");
    setNote(existing?.note || "");
    setCheckedAt(
      existing?.checkedAt
        ? localTime(existing.checkedAt)
        : localTime(new Date().toISOString()),
    );
    baseline.current = existing || null;
    editing.current = false;
  };
  useEffect(() => {
    const draft = {
      target: target.trim(),
      checkedAt:
        result === "unverified" || !Number.isFinite(Date.parse(checkedAt))
          ? null
          : new Date(checkedAt).toISOString(),
      result,
      note,
    };
    if (!editing.current || signature(draft) === signature(existing)) {
      loadExisting();
    } else if (signature(existing) !== signature(baseline.current))
      setMessage(
        "다른 탭에서 점검 기록이 변경됐습니다. 작성 중인 입력은 유지했습니다. 저장본을 확인해 주세요.",
      );
  }, [existing]);
  return (
    <form
      className="surface checklist-record"
      onSubmit={(e) => {
        e.preventDefault();
        if (
          result !== "unverified" &&
          (!target.trim() ||
            !checkedAt ||
            !Number.isFinite(Date.parse(checkedAt)))
        ) {
          setMessage("확인 대상과 확인 일시를 입력해 주세요.");
          return;
        }
        const next: ChecklistRecord = {
          target: target.trim(),
          checkedAt:
            result === "unverified" ? null : new Date(checkedAt).toISOString(),
          result,
          note,
        };
        const ok = saveChecklistRecord(item.id, next, baseline.current);
        if (ok) {
          baseline.current = next;
          editing.current = false;
        }
        setMessage(
          ok
            ? "개인 점검 기록을 이 브라우저에 저장했습니다."
            : "기록을 저장하지 못했습니다. 입력은 유지됩니다.",
        );
      }}
    >
      <h3>개인 점검 기록</h3>
      <p>이 표시는 안전성 인증이나 규정 준수 판정이 아닙니다.</p>
      <label>
        점검 대상
        <input
          value={target}
          maxLength={1000}
          onChange={(e) => {
            editing.current = true;
            setTarget(e.target.value);
          }}
          placeholder="예: 서비스명 · 배포환경 · 버전"
        />
      </label>
      <label>
        확인 일시
        <input
          type="datetime-local"
          value={checkedAt}
          onChange={(e) => {
            editing.current = true;
            setCheckedAt(e.target.value);
          }}
        />
      </label>
      <label>
        확인 결과
        <select
          aria-label="확인 결과"
          value={result}
          onChange={(e) => (
            (editing.current = true),
            setResult(e.target.value as ChecklistRecord["result"])
          )}
        >
          <option value="unverified">미확인</option>
          <option value="pass">확인한 조건 충족</option>
          <option value="fail">개선 필요</option>
          <option value="not_applicable">해당 없음</option>
        </select>
      </label>
      <label>
        확인 메모
        <textarea
          rows={3}
          value={note}
          maxLength={100000}
          onChange={(e) => {
            editing.current = true;
            setNote(e.target.value);
          }}
        />
      </label>
      <button className="primary-button">점검 기록 저장</button>
      {message && <p role="status">{message}</p>}
      {message.includes("다른 탭") && (
        <button
          type="button"
          onClick={() => {
            loadExisting();
            setMessage("저장된 점검 기록을 불러왔습니다.");
          }}
        >
          입력 대신 저장된 점검 기록 불러오기
        </button>
      )}
    </form>
  );
}
export const ChecklistView: React.FC = () => {
  const {
    checklists,
    checklistProgress,
    toggleChecklist,
    route,
    navigate,
    setRouteQuery,
  } = useLearning();
  const category = route.category,
    priority = route.params.priority || "ALL";
  const categories = [...new Set(checklists.map((v) => v.category))];
  const selected = route.id ? checklists.find((v) => v.id === route.id) : null;
  const filtered = checklists.filter(
    (v) =>
      (!route.id || v.id === route.id) &&
      (category === "ALL" || v.category === category) &&
      (priority === "ALL" || v.priority === priority) &&
      (!route.query ||
        `${v.title} ${v.description}`
          .toLocaleLowerCase()
          .includes(route.query.toLocaleLowerCase())),
  );
  useEffect(() => {
    if (selected) document.getElementById("checklist-" + selected.id)?.focus();
  }, [route.id]);
  const count = checklists.filter((v) => checklistProgress[v.id]).length;
  return (
    <section className="space-y-6">
      <div className="page-title">
        <span className="eyebrow">PERSONAL CHECKLIST</span>
        <h1>보안 & 운영 실무 체크리스트</h1>
        <p>
          개인 점검 표시 {count} / {checklists.length}. 학습 이해 완료와 실무
          확인 결과는 별도로 기록합니다.
        </p>
        <p className="notice">
          개인 점검 진행은 안전성 인증 또는 보안 준수 판정을 의미하지 않습니다.
        </p>
      </div>
      <div className="surface toolbar">
        <label>
          점검 검색
          <input
            value={route.query}
            onChange={(e) => setRouteQuery({ q: e.target.value })}
          />
        </label>
        <label>
          점검 분류
          <select
            aria-label="점검 분류"
            value={category}
            onChange={(e) => setRouteQuery({ category: e.target.value })}
          >
            <option value="ALL">전체</option>
            {categories.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          점검 우선순위
          <select
            aria-label="점검 우선순위"
            value={priority}
            onChange={(e) => setRouteQuery({ priority: e.target.value })}
          >
            <option value="ALL">전체</option>
            {["CRITICAL", "HIGH", "MEDIUM"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        {route.id && (
          <button onClick={() => navigate("checklists")}>전체 점검 목록</button>
        )}
      </div>
      {route.id && !selected && (
        <div className="empty-state" role="alert">
          요청한 점검 항목을 찾을 수 없습니다.
        </div>
      )}
      {!route.id && !filtered.length && (
        <div className="empty-state">조건에 맞는 점검 항목이 없습니다.</div>
      )}
      {filtered.map((item) => (
        <article
          key={item.id}
          id={"checklist-" + item.id}
          tabIndex={-1}
          className="surface space-y-4"
        >
          <div className="section-heading">
            <h2>
              <button onClick={() => navigate("checklists", item.id)}>
                {item.title}
              </button>
            </h2>
            <button
              aria-label={`${item.title} 개인 점검 표시`}
              aria-pressed={!!checklistProgress[item.id]}
              onClick={() => toggleChecklist(item.id)}
            >
              {checklistProgress[item.id] ? "점검 표시 해제" : "개인 점검 표시"}
            </button>
          </div>
          <p>
            {item.category} · {item.priority}
          </p>
          <p>{item.description}</p>
          <p>
            <strong>검증 방법: </strong>
            {item.verificationMethod}
          </p>
          {item.codeExample && (
            <CodeBlock
              code={item.codeExample}
              language="text"
              filename="검증 예제"
            />
          )}
          <ContentProvenance content={item} compact />
          {selected?.id === item.id ? (
            <RecordEditor item={item} />
          ) : (
            <button onClick={() => navigate("checklists", item.id)}>
              대상·결과·메모 기록
            </button>
          )}
        </article>
      ))}
    </section>
  );
};
