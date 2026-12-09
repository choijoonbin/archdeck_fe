import React from "react";
import { safeExternalUrl } from "../common/ContentProvenance";
const labels: Record<string, string> = {
  single_publisher_evidence: "한 발행처의 근거만 있습니다.",
  same_publisher_references:
    "동일 발행처를 여러 번 인용했습니다. 독립 근거로 계산하지 마세요.",
  absolute_claim_requires_review: "단정적인 표현의 적용 범위를 검토하세요.",
  future_event_requires_review: "미래 사건의 예정과 발생을 구분해 확인하세요.",
  possible_contradiction: "다른 근거와 모순될 가능성이 있습니다.",
  source_instructions: "원문에 지시문이 포함됐을 수 있습니다.",
  missing_evidence: "연결된 인용 근거가 필요합니다.",
  quote_not_found: "원문에서 인용문을 다시 확인해야 합니다.",
  out_of_window: "관찰 기간 밖의 자료입니다.",
  future_publication: "발행일이 미래로 기록돼 있습니다.",
  missing_publication_date: "발행일을 확인할 수 없습니다.",
  held: "근거 검토가 필요해 보류됐습니다.",
};
const describe = (value: unknown) =>
  typeof value === "string"
    ? labels[value] || `확인이 필요한 검증 항목: ${value}`
    : "검증 결과를 확인해 주세요.";
export function EvidenceReview({ candidate: c }: { candidate: any }) {
  const docs = Array.isArray(c.documents) ? c.documents : [];
  const quality = c.quality || {};
  return (
    <section className="evidence-documents" aria-label="주장과 수집 근거 대조">
      {(c.claims || []).map((claim: any, i: number) => {
        const review = quality.claims?.find(
          (item: any) =>
            item.claimId === claim.claim_id || item.claimId === claim.claimId,
        );
        return (
          <div className="evidence" key={claim.claim_id || i}>
            <h4>
              주장 {i + 1} · {claim.text}
            </h4>
            {review && (
              <p>
                서로 다른 발행처 그룹{" "}
                {review.independentPublisherCount ?? "미확인"}개 · 자동 신호이며
                사실성 검토가 필요합니다.
              </p>
            )}
            {review?.signals?.map((signal: string, index: number) => (
              <p key={index}>{describe(signal)}</p>
            ))}
            {(claim.evidence || []).map((evidence: any, j: number) => {
              const sourceId = evidence.source_id || evidence.sourceId,
                doc = docs.find(
                  (item: any) => (item.source_id || item.sourceId) === sourceId,
                ),
                url = safeExternalUrl(doc?.url);
              return (
                <article className="evidence-document" key={j}>
                  <strong>
                    {doc?.title || `출처 ${sourceId || "미확인"}`}
                  </strong>
                  <blockquote>{evidence.quote}</blockquote>
                  {doc ? (
                    <>
                      <p>
                        발행일:{" "}
                        {doc.published_at || doc.publishedAt || "미확인"} ·
                        수집일: {doc.observed_at || doc.observedAt || "미확인"}
                      </p>
                      <p>
                        사건일:{" "}
                        {doc.event_at ||
                          doc.eventAt ||
                          "미확인 · 발행일과 구분"}
                      </p>
                      {url && (
                        <p>
                          <a href={url} target="_blank" rel="noreferrer">
                            원문에서 대조 ↗
                          </a>
                        </p>
                      )}
                      <p>
                        재사용 조건:{" "}
                        {doc.reuse_allowed === true || doc.reuseAllowed === true
                          ? "정책상 허용으로 기록됨 · 검토 필요"
                          : "확인 필요"}
                      </p>
                      {typeof doc.excerpt === "string" && (
                        <details>
                          <summary>수집한 문맥 보기</summary>
                          <p className="preserve-lines">{doc.excerpt}</p>
                        </details>
                      )}
                    </>
                  ) : (
                    <p className="review-conflict">
                      출처 문서가 후보에 연결되지 않았습니다. 게시 전에 근거를
                      확인하세요.
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        );
      })}
      <details>
        <summary>수집 근거와 검증 결과</summary>
        <p>
          인용문 연결과 결정적 품질 신호는 의미적 사실성·저작권 허용의 자동
          판정이 아닙니다.
        </p>
        {Array.isArray(c.issues) && c.issues.length > 0 ? (
          <ul>
            {c.issues.map((issue: any, i: number) => (
              <li key={i}>{describe(issue)}</li>
            ))}
          </ul>
        ) : (
          <p>
            기록된 프로그램 검증 문제는 없습니다. 사람이 주장과 적용 조건을
            확인해야 합니다.
          </p>
        )}
        {docs.map((doc: any, i: number) => (
          <article className="evidence-document" key={doc.source_id || i}>
            <h4>{doc.title || "제목 미확인"}</h4>
            <p>출처 ID: {doc.source_id || doc.sourceId || "미확인"}</p>
            <p>
              발행 {doc.published_at || doc.publishedAt || "미확인"} / 수집{" "}
              {doc.observed_at || doc.observedAt || "미확인"}
            </p>
            {safeExternalUrl(doc.url) && (
              <a
                href={safeExternalUrl(doc.url)}
                target="_blank"
                rel="noreferrer"
              >
                출처 열기 ↗
              </a>
            )}
          </article>
        ))}
        {quality.publisherGroups?.length > 0 && (
          <p>발행처 그룹: {quality.publisherGroups.join(", ")}</p>
        )}
        <details>
          <summary>원시 검증 구조</summary>
          <pre>{JSON.stringify({ quality, issues: c.issues }, null, 2)}</pre>
        </details>
      </details>
    </section>
  );
}
