import React from "react";
import { useLearning } from "../context/LearningContext";
export function LearningPathsView() {
  const {
    learningPaths,
    topics,
    completedTopics,
    recentTopics = [],
    route,
    navigate,
  } = useLearning();
  const paths = route.id
    ? learningPaths.filter((p) => p.id === route.id)
    : learningPaths;
  return (
    <section className="space-y-6">
      <div className="page-title">
        <span className="eyebrow">LEARNING PATHS</span>
        <h1>학습 경로</h1>
        <p>권장 순서와 선행 주제를 확인하고 다음 학습으로 이동하세요.</p>
      </div>
      {!paths.length && (
        <div className="empty-state">
          {route.id
            ? "요청한 학습 경로를 찾을 수 없습니다."
            : "등록된 학습 경로가 없습니다."}
        </div>
      )}
      {paths.map((path) => {
        const valid = path.topicIds.filter((id) =>
            topics.some((t) => t.id === id),
          ),
          done = valid.filter((id) => completedTopics.includes(id)),
          next = valid.find((id) => !completedTopics.includes(id));
        return (
          <article className="surface space-y-4" key={path.id}>
            <h2>
              <button onClick={() => navigate("paths", path.id)}>
                {path.title}
              </button>
            </h2>
            <p>{path.description}</p>
            <p>
              이해 완료 {done.length} / {valid.length}
            </p>
            {next ? (
              <button
                className="primary-button"
                onClick={() => {
                  const recent = recentTopics.find((t) => t.id === next);
                  navigate("topics", next, {
                    step: recent?.step || 0,
                    tab: recent?.tab || "overview",
                  });
                }}
              >
                다음 학습:{" "}
                {topics.find((t) => t.id === next)?.koreanTitle ||
                  topics.find((t) => t.id === next)?.title}
              </button>
            ) : (
              <p role="status">
                이 경로의 모든 등록 주제를 이해 완료로 표시했습니다. 필요한
                주제를 다시 복습할 수 있습니다.
              </p>
            )}
            <ol className="path-list">
              {path.topicIds.map((id) => {
                const topic = topics.find((t) => t.id === id);
                const prerequisites = path.prerequisites?.[id] || [];
                return (
                  <li key={id}>
                    <button
                      disabled={!topic}
                      onClick={() => navigate("topics", id)}
                    >
                      {topic?.koreanTitle ||
                        topic?.title ||
                        "현재 열람할 수 없는 주제"}
                    </button>
                    <span>
                      {completedTopics.includes(id) ? "이해 완료" : "학습 전"}
                    </span>
                    {prerequisites.length > 0 && (
                      <p className="muted">
                        선행 주제:{" "}
                        {prerequisites
                          .map(
                            (pre) =>
                              topics.find((t) => t.id === pre)?.title || pre,
                          )
                          .join(", ")}
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
          </article>
        );
      })}
    </section>
  );
}
