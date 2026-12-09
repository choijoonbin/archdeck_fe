import React from "react";

export interface Provenance {
  sources?: {
    url: string;
    title?: string;
    publisher?: string;
    applicableVersion?: string;
  }[];
  applicableVersion?: string;
  reviewedAt?: string | null;
  reviewStatus?: "unreviewed" | "reviewed" | "needs_review";
  reviewNote?: string;
  applicability?: string;
  publication?: {
    status: "active" | "review_required" | "withdrawn";
    reason?: string;
    replacementId?: string | null;
    updatedAt?: string;
  };
}
export function safeExternalUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : undefined;
  } catch {
    return;
  }
}
export function ContentProvenance({
  content,
  compact = false,
}: {
  content: Provenance;
  compact?: boolean;
}) {
  const safeText = (value: unknown) => (typeof value === "string" ? value : "");
  const reviewed =
    content.reviewStatus === "reviewed" &&
    typeof content.reviewedAt === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(content.reviewedAt);
  const state = content.publication?.status;
  return (
    <section className="content-provenance" aria-label="출처와 검토 정보">
      <h3>출처와 적용 범위</h3>
      {state && state !== "active" && (
        <p role="note" className="review-conflict">
          <strong>
            {state === "withdrawn" ? "철회된 콘텐츠" : "재검토가 필요한 콘텐츠"}
          </strong>
          {safeText(content.publication?.reason) &&
            ` · ${content.publication?.reason}`}
          {content.publication?.replacementId && (
            <span>
              {" "}
              · 대체 콘텐츠:{" "}
              <a
                href={`/insights/${encodeURIComponent(content.publication.replacementId)}`}
              >
                대체 인사이트 보기
              </a>
            </span>
          )}
        </p>
      )}
      <dl className="metadata-grid">
        <div>
          <dt>적용 버전</dt>
          <dd>{safeText(content.applicableVersion) || "미확인"}</dd>
        </div>
        <div>
          <dt>검토 상태</dt>
          <dd>
            {reviewed
              ? "검토 완료"
              : content.reviewStatus === "needs_review"
                ? "재검토 필요"
                : "미검토"}
          </dd>
        </div>
        <div>
          <dt>검토일</dt>
          <dd>{reviewed ? content.reviewedAt : "미확인"}</dd>
        </div>
      </dl>
      {safeText(content.applicability) && (
        <p>
          <strong>적용 조건</strong> {safeText(content.applicability)}
        </p>
      )}
      {!compact && safeText(content.reviewNote) && (
        <p>
          <strong>검토 메모</strong> {safeText(content.reviewNote)}
        </p>
      )}
      {Array.isArray(content.sources) && content.sources.length ? (
        <ul>
          {content.sources.map((source, i) => {
            const url = safeExternalUrl(source?.url);
            return (
              <li key={`${source?.url}-${i}`}>
                {url ? (
                  <a href={url} target="_blank" rel="noreferrer">
                    {safeText(source?.title) || url} ↗
                  </a>
                ) : (
                  <span>유효한 출처 주소가 필요합니다.</span>
                )}
                {safeText(source?.publisher) && (
                  <span> · {safeText(source.publisher)}</span>
                )}
                {safeText(source?.applicableVersion) && (
                  <span> · {safeText(source.applicableVersion)}</span>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="muted">
          등록된 출처가 없습니다. 적용 전에 근거를 확인해 주세요.
        </p>
      )}
    </section>
  );
}
