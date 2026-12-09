import React, { useEffect, useMemo, useState } from "react";
import { useLearning } from "../../context/LearningContext";
import { useAuth } from "../../context/AuthContext";
import { ApiError, request } from "../../services/apiClient";
import { ContentProvenance } from "../common/ContentProvenance";
import type { Insight } from "../../types";
import "../studio/authoring.css";
const dateOnly = (value?: string) =>
  value && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : "";
const domainOf = (value: Insight) =>
  value.domainId || (value as any).domain_id || "미분류";
function PublicationControls({
  item,
  refresh,
  items,
}: {
  item: Insight;
  refresh: () => Promise<void>;
  items: Insight[];
}) {
  const [state, setState] = useState(item.publication?.status || "active"),
    [reason, setReason] = useState(""),
    [replacement, setReplacement] = useState("");
  const [confirmed, setConfirmed] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  useEffect(() => {
    setState(item.publication?.status || "active");
    setReason("");
    setReplacement("");
    setConfirmed(false);
  }, [item.id, item.lockVersion]);
  return (
    <details className="surface">
      <summary>게시 상태 관리</summary>
      <form
        className="form-grid"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!confirmed || !reason.trim()) return;
          setBusy(true);
          setMessage("");
          try {
            await request(`/insights/${encodeURIComponent(item.id)}/status`, {
              method: "POST",
              body: JSON.stringify({
                lockVersion: item.lockVersion,
                status: state,
                reason,
                replacementId: replacement || undefined,
              }),
            });
            setConfirmed(false);
            setMessage("게시 상태와 변경 이력을 저장했습니다.");
            await refresh();
          } catch (error) {
            setConfirmed(false);
            if (error instanceof ApiError && error.status === 409) {
              setMessage(
                "다른 변경이 있습니다. 최신 내용을 다시 검토해 주세요.",
              );
              await refresh();
            } else setMessage((error as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          새 게시 상태
          <select
            aria-label="새 게시 상태"
            value={state}
            onChange={(e) => {
              setState(e.target.value as typeof state);
              setConfirmed(false);
            }}
          >
            <option value="active">게시 유지</option>
            <option value="review_required">재검토 필요</option>
            <option value="withdrawn">철회</option>
          </select>
        </label>
        <label>
          변경 사유
          <textarea
            aria-label="변경 사유"
            required
            maxLength={4000}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setConfirmed(false);
            }}
          />
        </label>
        <label>
          대체 인사이트 (선택)
          <select
            aria-label="대체 인사이트 (선택)"
            value={replacement}
            onChange={(e) => {
              setReplacement(e.target.value);
              setConfirmed(false);
            }}
          >
            <option value="">없음</option>
            {items
              .filter(
                (candidate) =>
                  candidate.id !== item.id &&
                  candidate.publication?.status !== "withdrawn",
              )
              .map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.title}
                </option>
              ))}
          </select>
        </label>
        <label className="setting-toggle">
          <span>변경 사유와 독자에게 표시될 상태를 확인했습니다.</span>
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
          />
        </label>
        <button
          disabled={
            busy ||
            !confirmed ||
            !reason.trim() ||
            item.lockVersion === undefined
          }
        >
          게시 상태 저장
        </button>
        {item.lockVersion === undefined && (
          <p>콘텐츠 버전을 확인할 수 없습니다. 다시 불러온 후 변경하세요.</p>
        )}
        <p role="status">{message}</p>
      </form>
    </details>
  );
}
function AnnotationControls({ item }: { item: Insight }) {
  const { topics, comparisons, checklists, refresh } = useLearning();
  const [value, setValue] = useState({
    relatedTopicIds: item.relatedTopicIds || [],
    relatedComparisonIds: item.relatedComparisonIds || [],
    relatedChecklistIds: item.relatedChecklistIds || [],
    impact: item.impact || "",
    uncertainty: item.uncertainty || "",
  });
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [dirty, setDirty] = useState(false);
  useEffect(() => {
    setValue({
      relatedTopicIds: item.relatedTopicIds || [],
      relatedComparisonIds: item.relatedComparisonIds || [],
      relatedChecklistIds: item.relatedChecklistIds || [],
      impact: item.impact || "",
      uncertainty: item.uncertainty || "",
    });
    setDirty(false);
  }, [item.id, item.lockVersion]);
  return (
    <details className="surface">
      <summary>적용 해석과 관련 학습 편집</summary>
      <form
        className="form-grid"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setMessage("");
          try {
            await request(
              `/insights/${encodeURIComponent(item.id)}/annotations`,
              {
                method: "POST",
                body: JSON.stringify({
                  lockVersion: item.lockVersion,
                  ...value,
                }),
              },
            );
            setMessage("해석과 관련 학습을 새 개정으로 저장했습니다.");
            setDirty(false);
            await refresh();
          } catch (error) {
            if (error instanceof ApiError && error.status === 409) {
              setMessage(
                "최신 인사이트가 변경됐습니다. 입력 내용은 보존됩니다. 새로 읽고 다시 대조해 주세요.",
              );
            } else if (error instanceof ApiError && error.fields.length) {
              setMessage(
                error.fields
                  .map((field) => `${field.path}: ${field.message}`)
                  .join(" · "),
              );
            } else setMessage((error as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <p>
          원문의 주장·근거와 구분되는 관리자의 해석입니다. 적용 범위와
          불확실성을 함께 남기세요.
        </p>
        <label>
          설계 영향
          <textarea
            aria-label="설계 영향"
            maxLength={10000}
            value={value.impact}
            onChange={(event) => {
              setValue({ ...value, impact: event.target.value });
              setDirty(true);
            }}
          />
        </label>
        <label>
          불확실성과 적용 한계
          <textarea
            aria-label="불확실성과 적용 한계"
            maxLength={10000}
            value={value.uncertainty}
            onChange={(event) => {
              setValue({ ...value, uncertainty: event.target.value });
              setDirty(true);
            }}
          />
        </label>
        <div className="editor-fields">
          {(
            [
              { key: "relatedTopicIds", label: "관련 아키텍처", items: topics },
              {
                key: "relatedComparisonIds",
                label: "관련 비교",
                items: comparisons,
              },
              {
                key: "relatedChecklistIds",
                label: "관련 점검",
                items: checklists,
              },
            ] as const
          ).map((field) => (
            <label key={field.key}>
              {field.label}
              <select
                aria-label={field.label}
                multiple
                value={value[field.key]}
                onChange={(event) => {
                  setValue({
                    ...value,
                    [field.key]: Array.from(
                      event.target.selectedOptions,
                      (option) => option.value,
                    ),
                  });
                  setDirty(true);
                }}
              >
                {field.items.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.title}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <button disabled={busy || !dirty || item.lockVersion === undefined}>
          해석과 관련 학습 저장
        </button>
        <p role="status">{message}</p>
      </form>
    </details>
  );
}
export function InsightsView() {
  const {
    insights: items,
    topics,
    comparisons,
    checklists,
    route,
    navigate,
    setRouteQuery,
    resourceErrors,
    insightsLoading,
    refresh,
    bookmarks,
    notes,
    toggleBookmark,
    updateNote,
  } = useLearning();
  const { user } = useAuth();
  const selected = items.find(
    (item) => item.id === route.id || (item as any).slug === route.id,
  );
  const storedNote = selected ? notes[selected.id] || "" : "";
  const [note, setNote] = useState(""),
    [baseNote, setBaseNote] = useState(""),
    [noteDirty, setNoteDirty] = useState(false),
    [noteConflict, setNoteConflict] = useState(false),
    [saved, setSaved] = useState("");
  useEffect(() => {
    setNote(storedNote);
    setBaseNote(storedNote);
    setNoteDirty(false);
    setNoteConflict(false);
    setSaved("");
  }, [selected?.id]);
  useEffect(() => {
    if (!noteDirty) {
      setNote(storedNote);
      setBaseNote(storedNote);
      setNoteConflict(false);
    } else if (storedNote !== baseNote) {
      setNoteConflict(true);
    }
  }, [storedNote, baseNote, noteDirty]);
  const domains = [...new Set(items.map(domainOf))].sort();
  const allTags = [...new Set(items.flatMap((item) => item.tags || []))].sort();
  const filtered = useMemo(
    () =>
      items
        .filter((item) => {
          const q = route.query.trim().toLocaleLowerCase("ko-KR"),
            day = dateOnly(item.publishedAt);
          return (
            (!q ||
              [item.title, item.summary, ...(item.tags || [])]
                .join(" ")
                .toLocaleLowerCase("ko-KR")
                .includes(q)) &&
            (!route.domain || domainOf(item) === route.domain) &&
            (!route.from || (!!day && day >= route.from)) &&
            (!route.to || (!!day && day <= route.to)) &&
            route.tags.every((tag) => item.tags?.includes(tag))
          );
        })
        .sort((a, b) =>
          (b.publishedAt || "").localeCompare(a.publishedAt || ""),
        ),
    [
      items,
      route.query,
      route.domain,
      route.from,
      route.to,
      route.tags.join(","),
    ],
  );
  const listParams = { ...route.params, tag: route.tags };
  const open = (item: Insight) => navigate("insights", item.id, listParams);
  const error = resourceErrors.insights;
  if (route.id)
    return (
      <section className="insight-detail">
        <button onClick={() => navigate("insights", "", listParams)}>
          인사이트 목록으로
        </button>
        {error && (
          <p role="alert">
            {error}
            <button onClick={refresh}>다시 시도</button>
          </p>
        )}
        {insightsLoading && selected && (
          <p role="status">
            인사이트를 새로 고치는 중입니다. 현재 내용과 입력은 유지됩니다.
          </p>
        )}
        {insightsLoading && !selected ? (
          <p role="status">인사이트를 불러오는 중입니다.</p>
        ) : !selected && error ? null : !selected ? (
          <div className="empty-state">
            <h1>인사이트를 찾을 수 없습니다.</h1>
            <p>주소를 확인하거나 목록에서 다른 지식을 선택하세요.</p>
          </div>
        ) : (
          <>
            <article className="surface">
              <span className="eyebrow">
                {domainOf(selected)} ·{" "}
                {dateOnly(selected.publishedAt) || "게시일 미확인"}
              </span>
              <h1>{selected.title}</h1>
              <h2>무엇이 바뀌었나요?</h2>
              <p className="preserve-lines">{selected.summary}</p>
              <h2>확인할 주장과 근거</h2>
              {selected.claims?.length ? (
                selected.claims.map((claim, i) => (
                  <section className="evidence" key={i}>
                    <h3>{claim.text}</h3>
                    {claim.evidence?.map((evidence, j) => (
                      <blockquote key={j}>
                        {evidence.quote}
                        <small>출처 ID: {evidence.source_id}</small>
                      </blockquote>
                    ))}
                  </section>
                ))
              ) : (
                <p>등록된 주장 근거가 없습니다.</p>
              )}
              <h2>설계에 미치는 영향</h2>
              <p>
                {(selected as any).impact ||
                  selected.applicability ||
                  "구체적인 적용 영향은 아직 정리되지 않았습니다. 관련 토픽과 근거를 대조해 판단하세요."}
              </p>
              <h2>해석과 불확실성</h2>
              <p>
                {(selected as any).uncertainty ||
                  "인용 연결 검사는 의미적 사실성이나 모든 환경의 적용 가능성을 보장하지 않습니다. 출처의 조건과 검토 범위를 확인하세요."}
              </p>
              <ContentProvenance content={selected} />
              <section>
                <h2>함께 볼 지식</h2>
                {[
                  ...topics
                    .filter((item) =>
                      selected.relatedTopicIds?.includes(item.id),
                    )
                    .map((item) => ({ item, view: "topics" as const })),
                  ...comparisons
                    .filter((item) =>
                      selected.relatedComparisonIds?.includes(item.id),
                    )
                    .map((item) => ({ item, view: "comparisons" as const })),
                  ...checklists
                    .filter((item) =>
                      selected.relatedChecklistIds?.includes(item.id),
                    )
                    .map((item) => ({ item, view: "checklists" as const })),
                ].map(({ item, view }) => (
                  <p key={`${view}-${item.id}`}>
                    <button onClick={() => navigate(view, item.id)}>
                      {item.title}
                    </button>
                  </p>
                ))}
                {![
                  ...(selected.relatedTopicIds || []),
                  ...(selected.relatedComparisonIds || []),
                  ...(selected.relatedChecklistIds || []),
                ].length && (
                  <p className="muted">연결된 학습 항목이 없습니다.</p>
                )}
              </section>
              <div className="toolbar">
                <button
                  aria-pressed={bookmarks.includes(selected.id)}
                  onClick={() => {
                    const ok = toggleBookmark(selected.id);
                    setSaved(
                      ok
                        ? "이 계정의 브라우저 북마크를 저장했습니다."
                        : "북마크를 저장하지 못했습니다.",
                    );
                  }}
                >
                  {bookmarks.includes(selected.id)
                    ? "북마크 해제"
                    : "인사이트 북마크"}
                </button>
              </div>
              <label>
                내 인사이트 메모
                <textarea
                  aria-label="내 인사이트 메모"
                  className="insight-note"
                  value={note}
                  maxLength={100000}
                  onChange={(e) => {
                    setNote(e.target.value);
                    setNoteDirty(e.target.value !== baseNote);
                    setSaved("");
                  }}
                />
              </label>
              {noteConflict && (
                <div className="notice" role="alert">
                  <p>
                    다른 탭에서 메모가 변경됐습니다. 현재 입력은 유지하며 이전
                    내용으로 덮어쓰지 않습니다.
                  </p>
                  <button
                    onClick={() => {
                      const url = URL.createObjectURL(
                        new Blob(
                          [
                            JSON.stringify(
                              {
                                version: 1,
                                contentId: selected.id,
                                text: note,
                                baseText: baseNote,
                                exportedAt: new Date().toISOString(),
                              },
                              null,
                              2,
                            ),
                          ],
                          { type: "application/json" },
                        ),
                      );
                      const link = document.createElement("a");
                      link.href = url;
                      link.download = "archdeck-insight-note-draft.json";
                      link.click();
                      setTimeout(() => URL.revokeObjectURL(url), 1000);
                    }}
                  >
                    입력 메모 JSON 백업
                  </button>
                  <button
                    onClick={() => {
                      if (
                        !confirm(
                          "현재 입력을 백업했나요? 다른 탭에서 저장한 최신 메모를 불러옵니다.",
                        )
                      )
                        return;
                      setNote(storedNote);
                      setBaseNote(storedNote);
                      setNoteDirty(false);
                      setNoteConflict(false);
                      setSaved("");
                    }}
                  >
                    다른 탭 메모 불러오기
                  </button>
                </div>
              )}
              <button
                className="primary-button"
                disabled={noteConflict}
                onClick={() => {
                  const ok = updateNote(selected.id, note, baseNote);
                  if (ok) {
                    setBaseNote(note);
                    setNoteDirty(false);
                    setNoteConflict(false);
                  }
                  setSaved(
                    ok
                      ? "이 계정의 브라우저에 메모를 저장했습니다."
                      : "메모를 저장하지 못했습니다. 입력 내용을 백업해 주세요.",
                  );
                }}
              >
                인사이트 메모 저장
              </button>
              <p role="status">{saved}</p>
            </article>
            {user?.role === "ADMIN" && (
              <>
                <AnnotationControls item={selected} />
                <PublicationControls
                  key={selected.id}
                  item={selected}
                  refresh={refresh}
                  items={items}
                />
              </>
            )}
          </>
        )}
      </section>
    );
  return (
    <section>
      <div className="page-title">
        <span className="eyebrow">REVIEWED KNOWLEDGE</span>
        <h1>트렌드·인사이트</h1>
        <p>검토된 변화에서 근거와 관련 학습으로 이어집니다.</p>
      </div>
      <div className="insight-toolbar">
        <label>
          인사이트 검색
          <input
            type="search"
            value={route.query}
            onChange={(e) => setRouteQuery({ q: e.target.value })}
          />
        </label>
        <label>
          분야
          <select
            aria-label="분야"
            value={route.domain}
            onChange={(e) => setRouteQuery({ domain: e.target.value })}
          >
            <option value="">모든 분야</option>
            {domains.map((domain) => (
              <option key={domain}>{domain}</option>
            ))}
          </select>
        </label>
        <label>
          게시 시작일
          <input
            type="date"
            value={route.from}
            onChange={(e) => setRouteQuery({ from: e.target.value })}
          />
        </label>
        <label>
          게시 종료일
          <input
            type="date"
            value={route.to}
            min={route.from || undefined}
            onChange={(e) => setRouteQuery({ to: e.target.value })}
          />
        </label>
        <label>
          태그 필터
          <select
            aria-label="태그 필터"
            multiple
            value={route.tags}
            onChange={(e) =>
              setRouteQuery({
                tag: Array.from(
                  e.target.selectedOptions,
                  (option) => option.value,
                ),
              })
            }
          >
            {allTags.map((tag) => (
              <option key={tag}>{tag}</option>
            ))}
          </select>
        </label>
        <button
          onClick={() =>
            setRouteQuery({ q: "", domain: "", from: "", to: "", tag: [] })
          }
        >
          필터 초기화
        </button>
      </div>
      {insightsLoading && items.length > 0 && (
        <p role="status">
          인사이트를 새로 고치는 중입니다. 현재 목록은 유지됩니다.
        </p>
      )}
      {error ? (
        <div role="alert">
          <p>{error}</p>
          <button onClick={refresh}>다시 시도</button>
        </div>
      ) : insightsLoading && !items.length ? (
        <p role="status">인사이트를 불러오는 중입니다.</p>
      ) : !items.length ? (
        <div className="empty-state">
          아직 게시된 인사이트가 없습니다. 검토가 끝난 지식이 이곳에 표시됩니다.
        </div>
      ) : !filtered.length ? (
        <div className="empty-state">
          조건에 맞는 인사이트가 없습니다. 검색과 필터를 바꿔 보세요.
        </div>
      ) : (
        <>
          <p>{filtered.length}개 인사이트</p>
          <div className="content-grid">
            {filtered.map((item) => (
              <article className="surface" key={item.id}>
                <span className="eyebrow">
                  {domainOf(item)} ·{" "}
                  {dateOnly(item.publishedAt) || "게시일 미확인"}
                </span>
                <h2>
                  <button onClick={() => open(item)}>{item.title}</button>
                </h2>
                {item.publication?.status &&
                  item.publication.status !== "active" && (
                    <p className="review-conflict">
                      {item.publication.status === "withdrawn"
                        ? "철회됨"
                        : "재검토 필요"}
                    </p>
                  )}
                <p>{item.summary}</p>
                <button onClick={() => open(item)}>근거와 상세 읽기</button>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
