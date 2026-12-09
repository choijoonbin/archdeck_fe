import React, { useEffect, useMemo, useState } from "react";
import { request } from "../../services/apiClient";
import { useLearning } from "../../context/LearningContext";
import { useAuth } from "../../context/AuthContext";
import { ArchitectureDiagram, validateDiagram } from "../ArchitectureDiagram";
import { ContentProvenance } from "../common/ContentProvenance";
import { ContentPreview } from "./ContentPreview";
import "./authoring.css";

type Value = Record<string, any>;
type Issue = { path: string; message: string };
type Field = {
  key: string;
  label: string;
  type?: "text" | "textarea" | "lines" | "number" | "select";
  options?: string[];
};
const kinds = [
  ["topics", "아키텍처"],
  ["comparisons", "비교"],
  ["glossary", "용어"],
  ["checklists", "체크리스트"],
];
const categories: Record<string, string[]> = {
  topics: [
    "IAM & Auth",
    "Frontend Architecture",
    "Backend & BFF",
    "Security & Defense",
  ],
  glossary: [
    "Protocol & Spec",
    "Security Attack & Defense",
    "Architecture Pattern",
    "Identity & Cryptography",
  ],
  checklists: [
    "XSS Defense",
    "CSRF Defense",
    "OIDC & Token",
    "BFF & Session",
    "Infra & IAM",
  ],
};
function blank(kind: string): Value {
  const common = {
    title: "",
    category: categories[kind]?.[0] || "",
    sources: [],
    applicableVersion: "",
    reviewedAt: null,
    reviewStatus: "unreviewed",
    reviewNote: "",
    applicability: "",
  };
  if (kind === "topics")
    return {
      ...common,
      slug: "",
      koreanTitle: "",
      summary: "",
      overview: "",
      badges: [],
      readingTimeMinutes: 5,
      diagramNodes: [],
      diagramEdges: [],
      flowSteps: [],
      keyTakeaways: [],
      tradeOffs: { pros: [], cons: [] },
      codeSnippets: [],
      securityChecklistIds: [],
      relatedTermIds: [],
      relatedTopicIds: [],
    };
  if (kind === "glossary")
    return {
      ...common,
      term: "",
      koreanName: "",
      shortDef: "",
      fullDef: "",
      keyPoints: [],
      securityRelevance: "",
      tags: [],
      relatedTopicIds: [],
    };
  if (kind === "comparisons")
    return {
      ...common,
      subtitle: "",
      subjects: [],
      dimensions: [],
      decisionGuide: [],
    };
  return {
    ...common,
    description: "",
    priority: "HIGH",
    verificationMethod: "",
    codeExample: "",
    relatedTermIds: [],
  };
}
function issueList(error: unknown): Issue[] {
  const value = error as {
    fieldErrors?: Issue[];
    fields?: Issue[];
    message?: string;
  };
  const list = value.fieldErrors || value.fields;
  return Array.isArray(list)
    ? list
    : [{ path: "", message: value.message || "저장을 완료하지 못했습니다." }];
}
function InputField({
  field,
  value,
  onChange,
  prefix = "",
}: {
  field: Field;
  value: any;
  onChange: (value: any) => void;
  prefix?: string;
}) {
  const path = prefix ? `${prefix}.${field.key}` : field.key;
  const text =
    field.type === "lines"
      ? Array.isArray(value)
        ? value.join("\n")
        : ""
      : (value ?? "");
  return (
    <label
      data-field-path={path}
      className={
        ["textarea", "lines"].includes(field.type || "")
          ? "editor-wide"
          : undefined
      }
    >
      {field.label}
      {field.type === "select" ? (
        <select
          id={`studio-${path}`}
          aria-label={field.label}
          value={text}
          onChange={(e) => onChange(e.target.value)}
        >
          {field.options?.map((x) => (
            <option key={x} value={x}>
              {(
                {
                  unreviewed: "미검토",
                  reviewed: "검토 완료",
                  needs_review: "재검토 필요",
                  client: "사용자 단말",
                  gateway: "게이트웨이",
                  server: "서비스 서버",
                  auth: "인증 서버",
                  database: "데이터베이스",
                  request: "요청",
                  response: "응답",
                  internal: "내부 처리",
                  event: "이벤트",
                  error: "오류·거부",
                  positive: "유리",
                  warning: "주의",
                  negative: "불리",
                  neutral: "중립",
                  CRITICAL: "최우선",
                  HIGH: "높음",
                  MEDIUM: "보통",
                } as Record<string, string>
              )[x] || x}
            </option>
          ))}
        </select>
      ) : ["textarea", "lines"].includes(field.type || "") ? (
        <textarea
          id={`studio-${path}`}
          aria-label={field.label}
          value={text}
          rows={3}
          onChange={(e) =>
            onChange(
              field.type === "lines"
                ? e.target.value
                    .split("\n")
                    .map((x) => x.trim())
                    .filter(Boolean)
                : e.target.value,
            )
          }
        />
      ) : (
        <input
          id={`studio-${path}`}
          aria-label={field.label}
          type={field.type === "number" ? "number" : "text"}
          min={field.type === "number" ? 0 : undefined}
          value={text}
          onChange={(e) =>
            onChange(
              field.type === "number" ? Number(e.target.value) : e.target.value,
            )
          }
        />
      )}
    </label>
  );
}
function ObjectList({
  label,
  path,
  values,
  fields,
  defaults,
  onChange,
  extra,
}: {
  label: string;
  path: string;
  values: Value[];
  fields: Field[];
  defaults: Value;
  onChange: (value: Value[]) => void;
  extra?: (
    item: Value,
    index: number,
    change: (value: Value) => void,
  ) => React.ReactNode;
}) {
  const list = Array.isArray(values) ? values : [];
  return (
    <fieldset className="editor-section">
      <legend>{label}</legend>
      {list.map((item, index) => (
        <div className="editor-array-item" key={index}>
          <h4>
            {label} {index + 1}
          </h4>
          <div className="editor-fields">
            {fields.map((field) => (
              <InputField
                key={field.key}
                field={{
                  ...field,
                  label: `${label} ${index + 1} · ${field.label}`,
                }}
                prefix={`${path}.${index}`}
                value={item?.[field.key]}
                onChange={(value) =>
                  onChange(
                    list.map((entry, i) =>
                      i === index ? { ...entry, [field.key]: value } : entry,
                    ),
                  )
                }
              />
            ))}
          </div>
          {extra?.(item || {}, index, (value) =>
            onChange(list.map((entry, i) => (i === index ? value : entry))),
          )}
          <button
            type="button"
            onClick={() => onChange(list.filter((_, i) => i !== index))}
          >
            {label} {index + 1} 삭제
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...list, structuredClone(defaults)])}
      >
        {label} 추가
      </button>
    </fieldset>
  );
}
export function ContentStudio() {
  const { refresh } = useLearning();
  const { user } = useAuth();
  const [kind, setKind] = useState("topics"),
    [selected, setSelected] = useState("");
  const [text, setText] = useState(() =>
    JSON.stringify(blank("topics"), null, 2),
  );
  const [items, setItems] = useState<Value[]>([]),
    [loading, setLoading] = useState(false),
    [loadError, setLoadError] = useState("");
  const [message, setMessage] = useState(""),
    [issues, setIssues] = useState<Issue[]>([]),
    [busy, setBusy] = useState(false),
    [dirty, setDirty] = useState(false);
  const [draft, setDraft] = useState<{ text: string; savedAt: string } | null>(
      null,
    ),
    [draftError, setDraftError] = useState("");
  const key = `archdeck:studio:v1:${location.origin}:${user?.id || ""}:${kind}:${selected || "new"}`;
  const parsed = useMemo(() => {
    try {
      const value = JSON.parse(text);
      return value && typeof value === "object" && !Array.isArray(value)
        ? (value as Value)
        : null;
    } catch {
      return null;
    }
  }, [text]);
  const graphErrors =
    kind === "topics" && parsed ? validateDiagram(parsed) : [];
  async function load() {
    setLoading(true);
    setLoadError("");
    try {
      const data = await request<Value[]>(`/${kind}`);
      setItems(Array.isArray(data) ? data : []);
    } catch (e) {
      setLoadError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    request<Value[]>(`/${kind}`)
      .then((data) => {
        if (active) setItems(Array.isArray(data) ? data : []);
      })
      .catch((e) => {
        if (active) setLoadError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [kind]);
  useEffect(() => {
    setDraft(null);
    setDraftError("");
    try {
      const data = JSON.parse(localStorage.getItem(key) || "null");
      if (
        data?.version === 1 &&
        typeof data.text === "string" &&
        typeof data.savedAt === "string"
      )
        setDraft(data);
    } catch {
      setDraftError(
        "이 브라우저의 초안을 읽을 수 없습니다. 기존 초안은 덮어쓰지 않습니다.",
      );
    }
  }, [key]);
  useEffect(() => {
    if (!dirty) return;
    const before = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", before);
    return () => window.removeEventListener("beforeunload", before);
  }, [dirty]);
  const edit = (value: string) => {
    setText(value);
    setDirty(true);
    setMessage("");
    setIssues([]);
    if (!user || draftError) return;
    try {
      localStorage.setItem(
        key,
        JSON.stringify({
          version: 1,
          text: value,
          savedAt: new Date().toISOString(),
        }),
      );
    } catch {
      setDraftError(
        "이 기기에 초안을 저장하지 못했습니다. JSON을 내보내 보관해 주세요.",
      );
    }
  };
  const update = (field: string, value: any) => {
    if (parsed) edit(JSON.stringify({ ...parsed, [field]: value }, null, 2));
  };
  const leave = () =>
    !dirty ||
    confirm(
      "아직 서버에 저장하지 않은 변경이 있습니다. 이 기기 초안 또는 JSON 백업을 확인한 뒤 이동할까요?",
    );
  const focus = (path: string) => {
    const node =
      document.getElementById(`studio-${path}`) ||
      document.querySelector<HTMLTextAreaElement>('[aria-label="JSON 편집"]');
    node?.focus();
    node?.scrollIntoView({ behavior: "auto", block: "center" });
  };
  const save = async () => {
    if (!parsed || graphErrors.length) {
      setMessage(
        graphErrors.length
          ? graphErrors.join(" ")
          : "JSON 형식을 확인해 주세요.",
      );
      focus("");
      return;
    }
    setBusy(true);
    setIssues([]);
    setMessage("");
    try {
      const result = await request<Value>(
        `/${kind}${selected ? `/${encodeURIComponent(selected)}` : ""}`,
        { method: selected ? "PUT" : "POST", body: JSON.stringify(parsed) },
      );
      try {
        localStorage.removeItem(key);
      } catch {
        /* The server save succeeded; retain the prior draft if storage is unavailable. */
      }
      setDirty(false);
      setDraft(null);
      setMessage("서버에 저장했습니다.");
      if (result?.id) {
        setSelected(result.id);
        setText(JSON.stringify(result, null, 2));
      }
      await load();
      await refresh();
    } catch (e) {
      const errors = issueList(e);
      setIssues(errors);
      setMessage((e as Error).message);
      focus(errors[0]?.path || "");
    } finally {
      setBusy(false);
    }
  };
  const commonFields: Field[] = [
    {
      key: kind === "glossary" ? "term" : "title",
      label: kind === "glossary" ? "용어" : "제목",
    },
    { key: "slug", label: "주소 식별자 (slug)" },
    ...(categories[kind]
      ? [
          {
            key: "category",
            label: "분류",
            type: "select" as const,
            options: categories[kind],
          },
        ]
      : [{ key: "category", label: "분류" }]),
    { key: "tags", label: "태그 (줄마다 하나)", type: "lines" },
  ];
  const contentFields: Record<string, Field[]> = {
    topics: [
      { key: "koreanTitle", label: "한국어 제목" },
      {
        key: "readingTimeMinutes",
        label: "예상 읽기 시간 (분)",
        type: "number",
      },
      { key: "summary", label: "요약", type: "textarea" },
      { key: "overview", label: "상세 개요", type: "textarea" },
      {
        key: "keyTakeaways",
        label: "핵심 시사점 (줄마다 하나)",
        type: "lines",
      },
      { key: "badges", label: "배지 (줄마다 하나)", type: "lines" },
    ],
    comparisons: [{ key: "subtitle", label: "비교 설명", type: "textarea" }],
    glossary: [
      { key: "koreanName", label: "한국어 이름" },
      { key: "shortDef", label: "짧은 정의", type: "textarea" },
      { key: "fullDef", label: "상세 정의", type: "textarea" },
      { key: "keyPoints", label: "핵심 내용 (줄마다 하나)", type: "lines" },
      { key: "specRef", label: "규격 참조" },
      { key: "securityRelevance", label: "보안 관련성", type: "textarea" },
    ],
    checklists: [
      { key: "description", label: "점검 설명", type: "textarea" },
      {
        key: "priority",
        label: "우선순위",
        type: "select",
        options: ["CRITICAL", "HIGH", "MEDIUM"],
      },
      { key: "verificationMethod", label: "확인 방법", type: "textarea" },
      { key: "codeExample", label: "검증 코드", type: "textarea" },
    ],
  };
  return (
    <section>
      <div className="page-title">
        <span className="eyebrow">CONTENT STUDIO</span>
        <h1>콘텐츠 스튜디오</h1>
        <p>필드별로 작성하고 독자에게 보일 내용을 확인한 뒤 저장하세요.</p>
      </div>
      <div className="toolbar">
        <label>
          콘텐츠 유형
          <select
            aria-label="콘텐츠 유형"
            value={kind}
            disabled={busy}
            onChange={(e) => {
              if (!leave()) return;
              setKind(e.target.value);
              setSelected("");
              setText(JSON.stringify(blank(e.target.value), null, 2));
              setDirty(false);
              setIssues([]);
              setMessage("");
            }}
          >
            {kinds.map(([id, title]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <label>
          편집 대상
          <select
            aria-label="편집 대상"
            value={selected}
            disabled={busy || loading}
            onChange={(e) => {
              if (!leave()) return;
              const id = e.target.value;
              setSelected(id);
              setText(
                JSON.stringify(
                  items.find((item) => item.id === id) || blank(kind),
                  null,
                  2,
                ),
              );
              setDirty(false);
              setIssues([]);
              setMessage("");
            }}
          >
            <option value="">새 콘텐츠</option>
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title || item.term}
              </option>
            ))}
          </select>
        </label>
        {loading && <span>목록을 불러오는 중입니다.</span>}
      </div>
      {loadError && (
        <p role="alert">
          {loadError} <button onClick={load}>목록 다시 시도</button>
        </p>
      )}
      {draft && (
        <aside className="draft-notice">
          <p>
            이 계정의 저장하지 않은 초안이 있습니다.{" "}
            {new Date(draft.savedAt).toLocaleString("ko-KR")}
          </p>
          <button
            onClick={() => {
              setText(draft.text);
              setDirty(true);
              setDraft(null);
            }}
          >
            초안 복구
          </button>
          <button
            onClick={() => {
              if (confirm("이 기기의 해당 초안만 지울까요?")) {
                try {
                  localStorage.removeItem(key);
                  setDraft(null);
                } catch {
                  setDraftError("초안을 지우지 못했습니다.");
                }
              }
            }}
          >
            보관 초안 지우기
          </button>
        </aside>
      )}
      {draftError && <p role="alert">{draftError}</p>}
      {dirty && (
        <p className="muted">
          서버에 저장하지 않은 변경 ·{" "}
          {draftError ? "이 기기 저장 불가" : "이 계정의 기기 초안으로 보존"}
        </p>
      )}
      {issues.length > 0 && (
        <div className="editor-error-list" role="alert">
          <h2>입력 내용을 확인해 주세요.</h2>
          <ul>
            {issues.map((issue, i) => (
              <li key={i}>
                <button onClick={() => focus(issue.path)}>
                  {issue.path || "요청"}: {issue.message}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {parsed ? (
        <div className="surface form-grid">
          <fieldset className="editor-section">
            <legend>기본 정보</legend>
            <div className="editor-fields">
              {commonFields.map((field) => (
                <InputField
                  key={field.key}
                  field={field}
                  value={parsed[field.key]}
                  onChange={(value) => update(field.key, value)}
                />
              ))}
            </div>
          </fieldset>
          <fieldset className="editor-section">
            <legend>내용</legend>
            <div className="editor-fields">
              {contentFields[kind].map((field) => (
                <InputField
                  key={field.key}
                  field={field}
                  value={parsed[field.key]}
                  onChange={(value) => update(field.key, value)}
                />
              ))}
              {kind === "topics" && (
                <>
                  <InputField
                    field={{
                      key: "pros",
                      label: "장점 (줄마다 하나)",
                      type: "lines",
                    }}
                    value={parsed.tradeOffs?.pros}
                    prefix="tradeOffs"
                    onChange={(value) =>
                      update("tradeOffs", { ...parsed.tradeOffs, pros: value })
                    }
                  />
                  <InputField
                    field={{
                      key: "cons",
                      label: "한계 (줄마다 하나)",
                      type: "lines",
                    }}
                    value={parsed.tradeOffs?.cons}
                    prefix="tradeOffs"
                    onChange={(value) =>
                      update("tradeOffs", { ...parsed.tradeOffs, cons: value })
                    }
                  />
                </>
              )}
            </div>
          </fieldset>
          <fieldset className="editor-section">
            <legend>근거와 검토</legend>
            <div className="editor-fields">
              <InputField
                field={{ key: "applicableVersion", label: "적용 버전" }}
                value={parsed.applicableVersion}
                onChange={(value) => update("applicableVersion", value)}
              />
              <InputField
                field={{
                  key: "applicability",
                  label: "적용 조건",
                  type: "textarea",
                }}
                value={parsed.applicability}
                onChange={(value) => update("applicability", value)}
              />
              <InputField
                field={{
                  key: "reviewStatus",
                  label: "검토 상태",
                  type: "select",
                  options: ["unreviewed", "reviewed", "needs_review"],
                }}
                value={parsed.reviewStatus || "unreviewed"}
                onChange={(value) => update("reviewStatus", value)}
              />
              <label>
                실제 검토일
                <input
                  id="studio-reviewedAt"
                  type="date"
                  value={parsed.reviewedAt || ""}
                  onChange={(e) => update("reviewedAt", e.target.value || null)}
                />
              </label>
              <InputField
                field={{
                  key: "reviewNote",
                  label: "검토 메모",
                  type: "textarea",
                }}
                value={parsed.reviewNote}
                onChange={(value) => update("reviewNote", value)}
              />
            </div>
            <p className="muted">
              검토하지 않은 날짜나 적용 버전을 추정해 입력하지 마세요. 검토
              완료에는 출처와 실제 검토일이 필요합니다.
            </p>
          </fieldset>
          <ObjectList
            label="출처"
            path="sources"
            values={parsed.sources}
            fields={[
              { key: "title", label: "제목" },
              { key: "url", label: "URL" },
              { key: "publisher", label: "발행처" },
              { key: "applicableVersion", label: "대상 버전" },
            ]}
            defaults={{ title: "", url: "", publisher: "" }}
            onChange={(value) => update("sources", value)}
          />
          {kind === "topics" && (
            <>
              <ObjectList
                label="구성요소"
                path="diagramNodes"
                values={parsed.diagramNodes}
                fields={[
                  { key: "id", label: "ID" },
                  { key: "label", label: "이름" },
                  { key: "subLabel", label: "설명" },
                  {
                    key: "type",
                    label: "유형",
                    type: "select",
                    options: [
                      "client",
                      "gateway",
                      "server",
                      "auth",
                      "database",
                    ],
                  },
                  { key: "icon", label: "아이콘" },
                  { key: "trustZone", label: "신뢰 영역" },
                  { key: "x", label: "X 좌표", type: "number" },
                  { key: "y", label: "Y 좌표", type: "number" },
                ]}
                defaults={{
                  id: "",
                  label: "",
                  subLabel: "",
                  type: "server",
                  icon: "Server",
                }}
                onChange={(value) => update("diagramNodes", value)}
              />
              <ObjectList
                label="연결선"
                path="diagramEdges"
                values={parsed.diagramEdges}
                fields={[
                  { key: "id", label: "ID" },
                  { key: "source", label: "출발 노드 ID" },
                  { key: "target", label: "도착 노드 ID" },
                  { key: "label", label: "설명" },
                  { key: "protocol", label: "프로토콜" },
                  {
                    key: "type",
                    label: "유형",
                    type: "select",
                    options: [
                      "request",
                      "response",
                      "internal",
                      "event",
                      "error",
                    ],
                  },
                  { key: "trustBoundary", label: "신뢰 경계" },
                ]}
                defaults={{ id: "", source: "", target: "", type: "request" }}
                onChange={(value) => update("diagramEdges", value)}
              />
              <ObjectList
                label="흐름 단계"
                path="flowSteps"
                values={parsed.flowSteps}
                fields={[
                  { key: "step", label: "순서", type: "number" },
                  { key: "title", label: "제목" },
                  { key: "actor", label: "주체" },
                  { key: "target", label: "대상" },
                  { key: "protocol", label: "프로토콜" },
                  { key: "action", label: "동작" },
                  { key: "description", label: "설명", type: "textarea" },
                  {
                    key: "payloadExample",
                    label: "요청 예시",
                    type: "textarea",
                  },
                  { key: "securityNote", label: "주의 사항", type: "textarea" },
                  {
                    key: "activeNodes",
                    label: "강조 노드 ID (줄마다 하나)",
                    type: "lines",
                  },
                  {
                    key: "activeEdgeIds",
                    label: "강조 연결 ID (줄마다 하나)",
                    type: "lines",
                  },
                ]}
                defaults={{
                  step: (parsed.flowSteps?.length || 0) + 1,
                  title: "",
                  actor: "",
                  target: "",
                  protocol: "",
                  action: "",
                  description: "",
                  activeNodes: [],
                  activeEdgeIds: [],
                }}
                onChange={(value) => update("flowSteps", value)}
              />
              <ObjectList
                label="코드 예제"
                path="codeSnippets"
                values={parsed.codeSnippets}
                fields={[
                  { key: "id", label: "ID" },
                  { key: "title", label: "제목" },
                  { key: "filename", label: "파일 이름" },
                  { key: "language", label: "언어" },
                  { key: "description", label: "설명", type: "textarea" },
                  { key: "code", label: "코드", type: "textarea" },
                ]}
                defaults={{
                  id: "",
                  title: "",
                  filename: "",
                  language: "",
                  description: "",
                  code: "",
                }}
                onChange={(value) => update("codeSnippets", value)}
              />
            </>
          )}
          {kind === "comparisons" && (
            <>
              <ObjectList
                label="비교 대상"
                path="subjects"
                values={parsed.subjects}
                fields={[
                  { key: "id", label: "ID" },
                  { key: "name", label: "이름" },
                  { key: "tag", label: "태그" },
                  { key: "iconName", label: "아이콘" },
                  { key: "recommendedFor", label: "추천 조건" },
                  { key: "description", label: "설명", type: "textarea" },
                ]}
                defaults={{
                  id: "",
                  name: "",
                  tag: "",
                  iconName: "Layers",
                  recommendedFor: "",
                  description: "",
                }}
                onChange={(value) => update("subjects", value)}
              />
              <ObjectList
                label="비교 기준"
                path="dimensions"
                values={parsed.dimensions}
                fields={[
                  { key: "key", label: "ID" },
                  { key: "name", label: "이름" },
                  { key: "description", label: "설명" },
                ]}
                defaults={{ key: "", name: "", values: {} }}
                extra={(dimension, index, change) => (
                  <div className="editor-fields">
                    {(Array.isArray(parsed.subjects) ? parsed.subjects : [])
                      .filter((subject: Value) => subject?.id)
                      .map((subject: Value) => (
                        <fieldset className="editor-section" key={subject.id}>
                          <legend>{subject.name || subject.id} 평가</legend>
                          {(
                            [
                              { key: "text", label: "평가" },
                              {
                                key: "status",
                                label: "평가 의미",
                                type: "select",
                                options: [
                                  "positive",
                                  "warning",
                                  "negative",
                                  "neutral",
                                ],
                              },
                              {
                                key: "detail",
                                label: "적용 조건과 설명",
                                type: "textarea",
                              },
                            ] as Field[]
                          ).map((field) => (
                            <InputField
                              key={field.key}
                              field={{
                                ...field,
                                label: `비교 기준 ${index + 1} · ${subject.name || subject.id} · ${field.label}`,
                              }}
                              prefix={`dimensions.${index}.values.${subject.id}`}
                              value={
                                dimension.values?.[subject.id]?.[field.key] ||
                                (field.key === "status" ? "neutral" : "")
                              }
                              onChange={(value) =>
                                change({
                                  ...dimension,
                                  values: {
                                    ...dimension.values,
                                    [subject.id]: {
                                      ...dimension.values?.[subject.id],
                                      [field.key]: value,
                                    },
                                  },
                                })
                              }
                            />
                          ))}
                        </fieldset>
                      ))}
                  </div>
                )}
                onChange={(value) => update("dimensions", value)}
              />
              <ObjectList
                label="판단 기준"
                path="decisionGuide"
                values={parsed.decisionGuide}
                fields={[
                  { key: "condition", label: "조건" },
                  { key: "recommendation", label: "추천" },
                  { key: "reason", label: "이유", type: "textarea" },
                ]}
                defaults={{ condition: "", recommendation: "", reason: "" }}
                onChange={(value) => update("decisionGuide", value)}
              />
            </>
          )}
          <fieldset className="editor-section">
            <legend>관련 항목</legend>
            <div className="editor-fields">
              {["topics", "glossary"].includes(kind) && (
                <InputField
                  field={{
                    key: "relatedTopicIds",
                    label: "관련 토픽 ID (줄마다 하나)",
                    type: "lines",
                  }}
                  value={parsed.relatedTopicIds}
                  onChange={(value) => update("relatedTopicIds", value)}
                />
              )}
              {["topics", "checklists"].includes(kind) && (
                <InputField
                  field={{
                    key: "relatedTermIds",
                    label: "관련 용어 ID (줄마다 하나)",
                    type: "lines",
                  }}
                  value={parsed.relatedTermIds}
                  onChange={(value) => update("relatedTermIds", value)}
                />
              )}
              {kind === "topics" && (
                <InputField
                  field={{
                    key: "securityChecklistIds",
                    label: "관련 점검 ID (줄마다 하나)",
                    type: "lines",
                  }}
                  value={parsed.securityChecklistIds}
                  onChange={(value) => update("securityChecklistIds", value)}
                />
              )}
            </div>
          </fieldset>
        </div>
      ) : (
        <p>유효한 JSON을 입력하면 필드 편집을 다시 사용할 수 있습니다.</p>
      )}
      <div className="studio-grid">
        <details className="surface" open>
          <summary>고급 JSON 편집</summary>
          <label>
            JSON 편집
            <textarea
              aria-label="JSON 편집"
              className="code-editor"
              value={text}
              onChange={(e) => edit(e.target.value)}
              spellCheck={false}
            />
          </label>
        </details>
        <article className="surface content-preview">
          <h2>미리보기</h2>
          {parsed ? (
            <>
              <ContentPreview content={parsed} kind={kind} />
              {kind === "topics" &&
                (graphErrors.length ? (
                  <div role="alert">
                    {graphErrors.map((error) => (
                      <p key={error}>{error}</p>
                    ))}
                  </div>
                ) : parsed.diagramNodes.length ? (
                  <ArchitectureDiagram
                    nodes={parsed.diagramNodes}
                    edges={parsed.diagramEdges || []}
                    activeStep={
                      parsed.flowSteps?.[0] || {
                        activeNodes: [],
                        activeEdgeIds: [],
                      }
                    }
                  />
                ) : (
                  <p>
                    이 콘텐츠는 단계 흐름 없이 개념과 적용 조건을 설명합니다.
                  </p>
                ))}
              <ContentProvenance content={parsed} />
              <details>
                <summary>전체 구조 보기</summary>
                <pre>{JSON.stringify(parsed, null, 2)}</pre>
              </details>
            </>
          ) : (
            <p>유효한 JSON을 입력해 주세요.</p>
          )}
        </article>
      </div>
      <div className="toolbar">
        <button className="primary-button" disabled={busy} onClick={save}>
          {busy ? "저장 중…" : "검증하고 서버 저장"}
        </button>
        <button
          onClick={() => {
            const url = URL.createObjectURL(
              new Blob([text], { type: "application/json" }),
            );
            const a = document.createElement("a");
            a.href = url;
            a.download = `${kind}-${selected || "draft"}.json`;
            a.click();
            URL.revokeObjectURL(url);
          }}
        >
          JSON 내보내기
        </button>
        {selected && (
          <button
            disabled={busy}
            onClick={async () => {
              if (!confirm("이 콘텐츠를 보관 처리할까요?")) return;
              setBusy(true);
              try {
                await request(
                  `/${kind}/${encodeURIComponent(selected)}?lockVersion=${parsed?.lockVersion ?? ""}`,
                  { method: "DELETE" },
                );
                setMessage("보관했습니다.");
                setSelected("");
                setText(JSON.stringify(blank(kind), null, 2));
                setDirty(false);
                await load();
                await refresh();
              } catch (e) {
                setMessage((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            보관
          </button>
        )}
      </div>
      <p role="status" aria-label="스튜디오 저장 상태">
        {message}
      </p>
    </section>
  );
}
