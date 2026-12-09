import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLearning } from "../../context/LearningContext";
import { View } from "../../lib/workspaceRoute";
interface SearchItem {
  id: string;
  view: View;
  title: string;
  summary: string;
  category: string;
  tags: string[];
}
export function CommandPalette({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const {
    topics,
    comparisons,
    glossaryTerms,
    checklists,
    insights,
    navigate,
    route,
    resourceErrors,
    refresh,
    setRouteQuery,
  } = useLearning();
  const [query, setQuery] = useState(route.query),
    [kind, setKind] = useState("all"),
    [category, setCategory] = useState(route.category),
    [tags, setTags] = useState(route.tags),
    [selected, setSelected] = useState(0);
  const dialog = useRef<HTMLDivElement>(null),
    input = useRef<HTMLInputElement>(null);
  const items: SearchItem[] = useMemo(
    () => [
      ...topics.map((v) => ({
        id: v.id,
        view: "topics" as View,
        title: v.title + " " + (v.koreanTitle || ""),
        summary: v.summary,
        category: v.category,
        tags: v.tags || v.badges || [],
      })),
      ...comparisons.map((v) => ({
        id: v.id,
        view: "comparisons" as View,
        title: v.title,
        summary: v.subtitle,
        category: v.category,
        tags: v.tags || [],
      })),
      ...glossaryTerms.map((v) => ({
        id: v.id,
        view: "glossary" as View,
        title: v.term + " " + v.koreanName,
        summary: v.shortDef,
        category: v.category,
        tags: v.tags || [],
      })),
      ...checklists.map((v) => ({
        id: v.id,
        view: "checklists" as View,
        title: v.title,
        summary: v.description,
        category: v.category,
        tags: v.tags || [v.priority],
      })),
      ...insights.map((v) => ({
        id: v.id,
        view: "insights" as View,
        title: v.title,
        summary: v.summary,
        category: v.domainId || "인사이트",
        tags: v.tags || [],
      })),
    ],
    [topics, comparisons, glossaryTerms, checklists, insights],
  );
  const filtered = items.filter(
    (v) =>
      (kind === "all" || v.view === kind) &&
      (category === "ALL" || v.category === category) &&
      tags.every((t) => v.tags.includes(t)) &&
      `${v.title} ${v.summary} ${v.tags.join(" ")}`
        .toLocaleLowerCase()
        .includes(query.trim().toLocaleLowerCase()),
  );
  const choose = (item: SearchItem) => {
    navigate(item.view, item.id);
    onClose();
  };
  useEffect(() => {
    if (!isOpen) return;
    const previous = document.activeElement as HTMLElement;
    input.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
      if (e.key === "Tab") {
        const nodes = dialog.current?.querySelectorAll<HTMLElement>(
          "button:not([disabled]),input,select,a[href]",
        );
        if (!nodes?.length) return;
        const first = nodes[0],
          last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      previous?.focus();
    };
  }, [isOpen]);
  const updateQuery = (q: string) => {
    setQuery(q);
    setSelected(0);
    setRouteQuery({ q });
  };
  if (!isOpen) return null;
  return (
    <div
      className="overlay"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="search-dialog surface"
        role="dialog"
        aria-modal="true"
        aria-labelledby="knowledge-search-title"
        ref={dialog}
      >
        <div className="section-heading">
          <h2 id="knowledge-search-title">통합 지식 검색</h2>
          <button onClick={onClose} aria-label="검색 닫기">
            닫기
          </button>
        </div>
        <label>
          검색어
          <input
            ref={input}
            value={query}
            onChange={(e) => updateQuery(e.target.value)}
            placeholder="아키텍처, 비교, 용어, 점검, 인사이트 검색..."
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelected((v) => Math.min(v + 1, filtered.length - 1));
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelected((v) => Math.max(v - 1, 0));
              }
              if (e.key === "Enter" && filtered[selected]) {
                e.preventDefault();
                choose(filtered[selected]);
              }
            }}
          />
        </label>
        <div className="toolbar">
          <label>
            콘텐츠 종류
            <select
              value={kind}
              onChange={(e) => {
                setKind(e.target.value);
                setSelected(0);
              }}
            >
              {[
                ["all", "전체 결과"],
                ["topics", "아키텍처 가이드"],
                ["comparisons", "비교 매트릭스"],
                ["glossary", "용어 사전"],
                ["checklists", "보안 체크리스트"],
                ["insights", "인사이트"],
              ].map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label>
            분류
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setSelected(0);
                setRouteQuery({ category: e.target.value });
              }}
            >
              <option value="ALL">전체</option>
              {[...new Set(items.map((v) => v.category))]
                .filter(Boolean)
                .map((v) => (
                  <option key={v}>{v}</option>
                ))}
            </select>
          </label>
        </div>
        <details>
          <summary>태그 다중 필터 ({tags.length})</summary>
          <div className="tag-filters">
            {[...new Set(items.flatMap((v) => v.tags))].map((tag) => (
              <label key={tag}>
                <input
                  type="checkbox"
                  checked={tags.includes(tag)}
                  onChange={() => {
                    const next = tags.includes(tag)
                      ? tags.filter((v) => v !== tag)
                      : [...tags, tag];
                    setTags(next);
                    setSelected(0);
                    setRouteQuery({ tag: next });
                  }}
                />
                {tag}
              </label>
            ))}
          </div>
        </details>
        {Object.keys(resourceErrors).length > 0 && (
          <div className="notice" role="status">
            일부 콘텐츠를 가져오지 못했습니다. 정상 응답 결과는 계속 검색할 수
            있습니다. <button onClick={refresh}>검색 데이터 다시 시도</button>
          </div>
        )}
        <p role="status">검색 결과 {filtered.length}개</p>
        <div className="search-results">
          {filtered.length ? (
            filtered.map((item, index) => (
              <button
                key={item.view + item.id}
                className={index === selected ? "selected" : ""}
                onClick={() => choose(item)}
              >
                <strong>{item.title}</strong>
                <span>
                  {item.category} · {item.summary}
                </span>
              </button>
            ))
          ) : (
            <p className="empty-state">검색 조건에 맞는 결과가 없습니다.</p>
          )}
        </div>
      </div>
    </div>
  );
}
