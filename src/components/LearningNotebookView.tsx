import React, { useState } from "react";
import { useLearning } from "../context/LearningContext";
import { useAuth } from "../context/AuthContext";
import { BackupPreview } from "../lib/learningStorage";
export function downloadJson(text: string, name: string) {
  const url = URL.createObjectURL(
    new Blob([text], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const LearningNotebookView: React.FC = () => {
  const learning = useLearning();
  const { user } = useAuth();
  const {
    topics,
    insights,
    bookmarks,
    completedTopics,
    notes,
    navigate,
    recentTopics = [],
    dirty,
    storageError,
    recoveryRaw,
  } = learning;
  const [text, setText] = useState(""),
    [preview, setPreview] = useState<BackupPreview | null>(null),
    [message, setMessage] = useState(""),
    [confirmed, setConfirmed] = useState(false),
    [scopeConfirmed, setScopeConfirmed] = useState(false),
    [deleteConfirmed, setDeleteConfirmed] = useState(false),
    [mode, setMode] = useState<"replace" | "merge">("replace");
  const items = [
    ...topics.map((t) => ({ ...t, view: "topics" as const })),
    ...insights.map((t) => ({ ...t, view: "insights" as const })),
  ];
  const list = (ids: string[], empty: string) =>
    ids.length ? (
      <ul className="library-list">
        {ids.map((id) => {
          const item = items.find((t) => t.id === id);
          return (
            <li key={id}>
              <button
                onClick={() => item && navigate(item.view, item.id)}
                disabled={!item}
              >
                {item?.title || `현재 콘텐츠에서 찾을 수 없는 기록: ${id}`}
              </button>
              <button
                aria-label={`${item?.title || id} 북마크 해제`}
                onClick={() => learning.toggleBookmark(id)}
              >
                북마크 해제
              </button>
            </li>
          );
        })}
      </ul>
    ) : (
      <p className="muted">{empty}</p>
    );
  const inspect = () => {
    try {
      setPreview(learning.previewImport(text));
      setMessage("");
      setConfirmed(false);
      setScopeConfirmed(false);
    } catch (e) {
      setPreview(null);
      setMessage((e as Error).message);
    }
  };
  const restore = () => {
    if (!preview || !confirmed || (preview.crossAccount && !scopeConfirmed))
      return;
    const ok = learning.importDataJson(text, mode, scopeConfirmed);
    setMessage(
      ok
        ? "학습 기록을 이 브라우저에 복원했습니다. 복원 전 기록으로 되돌릴 수 있습니다."
        : "복원한 기록을 저장하지 못했습니다. 원본과 입력을 유지했습니다.",
    );
    if (ok) {
      setText("");
      setPreview(null);
      setConfirmed(false);
    }
  };
  return (
    <section className="space-y-6">
      <div className="page-title">
        <span className="eyebrow">MY LIBRARY</span>
        <h1>내 학습 서재</h1>
        <p>
          북마크·메모·학습 진도·개인 점검은 현재 서비스와 계정의 이 브라우저에
          저장됩니다.
        </p>
      </div>
      {(dirty || storageError) && (
        <div className="notice" role="alert">
          <p>
            {storageError ||
              "아직 이 브라우저에 저장하지 못한 기록이 있습니다."}
          </p>
          <div className="toolbar">
            <button onClick={() => learning.retrySave()}>저장 다시 시도</button>
            <button
              onClick={() =>
                downloadJson(
                  learning.exportDataJson(),
                  "archdeck-unsaved-backup.json",
                )
              }
            >
              현재 입력 JSON 백업
            </button>
            <button
              onClick={() => {
                if (
                  window.confirm(
                    "미저장 입력이 바뀔 수 있습니다. 현재 입력을 백업했나요?",
                  )
                )
                  learning.reloadStored();
              }}
            >
              저장본 다시 읽기
            </button>
          </div>
        </div>
      )}
      {recoveryRaw !== null && (
        <article className="surface">
          <h2>손상된 원본 보호</h2>
          <p>
            기존 원본을 자동으로 덮어쓰지 않았습니다. 먼저 원본을 내려받고
            검증한 백업으로 복원해 주세요.
          </p>
          <button
            onClick={() =>
              downloadJson(recoveryRaw, "archdeck-original-recovery.json")
            }
          >
            손상 원본 다운로드
          </button>
        </article>
      )}
      <article className="surface">
        <h2>최근 열람</h2>
        {recentTopics.length ? (
          <ul className="library-list">
            {recentTopics.map((recent) => {
              const topic = topics.find((t) => t.id === recent.id);
              return (
                <li key={recent.id}>
                  <button
                    disabled={!topic}
                    onClick={() =>
                      navigate("topics", recent.id, {
                        tab: recent.tab,
                        step: recent.step,
                      })
                    }
                  >
                    {topic?.title || "현재 없는 토픽"} · {recent.step + 1}단계
                  </button>
                  <time dateTime={recent.viewedAt}>
                    {new Date(recent.viewedAt).toLocaleString("ko-KR")}
                  </time>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="muted">최근 읽은 토픽이 없습니다.</p>
        )}
      </article>
      <div className="content-grid">
        <article className="surface">
          <h2>북마크 ({bookmarks.length})</h2>
          {list(bookmarks, "북마크한 지식이 없습니다.")}
        </article>
        <article className="surface">
          <h2>
            이해 완료 (
            {topics.filter((t) => completedTopics.includes(t.id)).length}/
            {topics.length})
          </h2>
          <ul className="library-list">
            {topics
              .filter((t) => completedTopics.includes(t.id))
              .map((t) => (
                <li key={t.id}>
                  <button onClick={() => navigate("topics", t.id)}>
                    {t.title}
                  </button>
                  <button onClick={() => learning.toggleCompleted(t.id)}>
                    완료 표시 해제
                  </button>
                </li>
              ))}
          </ul>
        </article>
      </div>
      <article className="surface">
        <h2>내 메모</h2>
        {Object.entries(notes)
          .filter(([, note]) => note.trim())
          .map(([id, note]) => {
            const item = items.find((t) => t.id === id);
            return (
              <article key={id} className="note-entry">
                <h3>
                  <button
                    disabled={!item}
                    onClick={() =>
                      item && navigate(item.view, id, { tab: "note" })
                    }
                  >
                    {item?.title || `현재 없는 콘텐츠: ${id}`}
                  </button>
                </h3>
                <p className="whitespace-pre-wrap">{note}</p>
                <button onClick={() => learning.updateNote(id, "")}>
                  메모 삭제
                </button>
              </article>
            );
          })}
      </article>
      <article className="surface space-y-4">
        <h2>JSON 백업·복원</h2>
        <p>
          북마크·메모·진도·최근 열람·개인 점검만 포함합니다. 서버 콘텐츠·계정
          비밀번호는 포함하지 않습니다.
        </p>
        <button
          className="secondary-button"
          onClick={() =>
            downloadJson(
              learning.exportDataJson(),
              "archdeck-learning-backup.json",
            )
          }
        >
          JSON 내보내기
        </button>
        <label>
          백업 JSON (최대 2MB)
          <textarea
            rows={5}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setPreview(null);
              setConfirmed(false);
            }}
            placeholder="여기에 백업 JSON 문자열을 붙여넣으세요..."
          />
        </label>
        <button
          className="secondary-button"
          disabled={!text.trim()}
          onClick={inspect}
        >
          복원 미리보기
        </button>
        {preview && (
          <div className="notice">
            <h3>복원할 기록</h3>
            {dirty && (
              <p role="alert">
                미저장 입력을 JSON으로 백업하고 저장한 뒤 복원해 주세요.
              </p>
            )}
            <p>
              버전 {preview.version} · 북마크 {preview.counts.bookmarks} · 메모{" "}
              {preview.counts.notes} · 이해 완료 {preview.counts.completed} ·
              점검 {preview.counts.checks}
            </p>
            {preview.unknownReferences.length > 0 && (
              <p role="status">
                현재 콘텐츠에 없는 참조 {preview.unknownReferences.length}개는
                삭제하지 않고 보존합니다: {preview.unknownReferences.join(", ")}
              </p>
            )}
            <label>
              적용 방식
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as "replace" | "merge")}
              >
                <option value="replace">현재 기록 교체</option>
                <option value="merge">
                  기록 병합 (같은 항목은 백업 값 사용)
                </option>
              </select>
            </label>
            {preview.crossAccount && (
              <label>
                <input
                  type="checkbox"
                  checked={scopeConfirmed}
                  onChange={(e) => setScopeConfirmed(e.target.checked)}
                />
                다른 서비스·계정 또는 소유자 미확인 백업이며, 내 기록임을
                확인했습니다.
              </label>
            )}
            <label>
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
              />
              적용 범위를 확인했습니다. 기존 원본은 복원 전 백업으로 보존합니다.
            </label>
            <button
              className="primary-button"
              disabled={
                dirty || !confirmed || (preview.crossAccount && !scopeConfirmed)
              }
              onClick={restore}
            >
              확인한 기록 복원
            </button>
          </div>
        )}
        {learning.hasRestoreBackup && (
          <button
            onClick={() =>
              setMessage(
                learning.undoRestore()
                  ? "복원 전 원본으로 되돌렸습니다."
                  : "되돌리지 못했습니다. 현재 기록을 확인해 주세요.",
              )
            }
          >
            복원 전 기록으로 되돌리기
          </button>
        )}
        {message && <p role="status">{message}</p>}
      </article>
      <article className="surface">
        <h2>이 기기의 내 기록 지우기</h2>
        <p>
          {user?.displayName} 계정의 현재 서비스({location.origin})에서 이
          브라우저에 저장한 개인 기록과 복원 전 백업만 지웁니다. 다른 계정·서버
          콘텐츠·화면 설정은 유지됩니다.
        </p>
        <button
          onClick={() =>
            downloadJson(
              learning.exportDataJson(),
              "archdeck-before-delete.json",
            )
          }
        >
          삭제 전 JSON 백업
        </button>
        <label>
          <input
            type="checkbox"
            checked={deleteConfirmed}
            onChange={(e) => setDeleteConfirmed(e.target.checked)}
          />
          삭제 범위를 확인했고 필요한 기록을 백업했습니다.
        </label>
        <button
          className="danger-button"
          disabled={!deleteConfirmed}
          onClick={() => {
            const ok = learning.clearPersonalData();
            setMessage(
              ok
                ? "이 기기의 내 기록을 지웠습니다."
                : "기록을 지우지 못했습니다.",
            );
            if (ok) setDeleteConfirmed(false);
          }}
        >
          내 기록 삭제
        </button>
      </article>
    </section>
  );
};
