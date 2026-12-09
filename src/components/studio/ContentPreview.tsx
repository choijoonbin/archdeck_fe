import React from "react";
import { CodeBlock } from "../common/CodeBlock";
const array = (value: unknown): any[] => (Array.isArray(value) ? value : []);
const text = (value: unknown) =>
  typeof value === "string" || typeof value === "number" ? String(value) : "";
export function ContentPreview({
  content: c,
  kind,
}: {
  content: Record<string, any>;
  kind: string;
}) {
  return (
    <div aria-label="콘텐츠 읽기 미리보기">
      <span className="eyebrow">{text(c.category)}</span>
      <h3>{text(c.koreanTitle || c.title || c.term) || "제목 없음"}</h3>
      <p>{text(c.summary || c.subtitle || c.shortDef)}</p>
      <p className="preserve-lines">
        {text(c.overview || c.fullDef || c.description)}
      </p>
      {array(c.keyTakeaways || c.keyPoints).length > 0 && (
        <section>
          <h4>핵심 내용</h4>
          <ul>
            {array(c.keyTakeaways || c.keyPoints).map((item, i) => (
              <li key={i}>{text(item)}</li>
            ))}
          </ul>
        </section>
      )}
      {kind === "topics" && (
        <>
          <section>
            <h4>장점과 한계</h4>
            <ul>
              {array(c.tradeOffs?.pros).map((item, i) => (
                <li key={`p${i}`}>장점 · {text(item)}</li>
              ))}
              {array(c.tradeOffs?.cons).map((item, i) => (
                <li key={`c${i}`}>한계 · {text(item)}</li>
              ))}
            </ul>
          </section>
          {array(c.codeSnippets)
            .filter((item) => item && typeof item === "object")
            .map((code, i) => (
              <CodeBlock
                key={code.id || i}
                code={text(code.code)}
                language={text(code.language)}
                filename={text(code.filename)}
                title={text(code.title)}
              />
            ))}
          <section>
            <h4>단계 설명</h4>
            {array(c.flowSteps)
              .filter((item) => item && typeof item === "object")
              .map((step, i) => (
                <div key={i}>
                  <strong>
                    {text(step.step)}. {text(step.title)}
                  </strong>
                  <p>{text(step.description)}</p>
                  {step.securityNote && <p>{text(step.securityNote)}</p>}
                </div>
              ))}
          </section>
        </>
      )}
      {kind === "comparisons" && (
        <>
          <section>
            <h4>비교 대상</h4>
            {array(c.subjects)
              .filter(Boolean)
              .map((item, i) => (
                <div key={item.id || i}>
                  <strong>{text(item.name)}</strong>
                  <p>{text(item.description)}</p>
                  <p>추천 조건 · {text(item.recommendedFor)}</p>
                </div>
              ))}
          </section>
          <section>
            <h4>비교 기준</h4>
            {array(c.dimensions)
              .filter(Boolean)
              .map((dimension, i) => (
                <div key={dimension.key || i}>
                  <strong>{text(dimension.name)}</strong>
                  <p>{text(dimension.description)}</p>
                  <dl>
                    {array(c.subjects)
                      .filter(Boolean)
                      .map((subject, j) => (
                        <div key={subject.id || j}>
                          <dt>{text(subject.name)}</dt>
                          <dd>
                            {text(dimension.values?.[subject.id]?.text)} ·{" "}
                            {text(dimension.values?.[subject.id]?.detail)}
                          </dd>
                        </div>
                      ))}
                  </dl>
                </div>
              ))}
          </section>
          <section>
            <h4>판단 가이드</h4>
            {array(c.decisionGuide)
              .filter(Boolean)
              .map((rule, i) => (
                <div key={i}>
                  <strong>{text(rule.condition)}</strong>
                  <p>
                    {text(rule.recommendation)} · {text(rule.reason)}
                  </p>
                </div>
              ))}
          </section>
        </>
      )}
      {kind === "glossary" && (
        <>
          <p>{text(c.koreanName)}</p>
          <p>{text(c.securityRelevance)}</p>
          <p>{text(c.specRef)}</p>
        </>
      )}
      {kind === "checklists" && (
        <>
          <h4>확인 방법</h4>
          <p>{text(c.verificationMethod)}</p>
          {c.codeExample && (
            <CodeBlock code={text(c.codeExample)} language="text" />
          )}
        </>
      )}
      <section>
        <h4>관련 항목</h4>
        {[
          ...[...array(c.relatedTopicIds)].map((id) => ({
            id,
            view: "topics",
            label: "토픽",
          })),
          ...array(c.relatedTermIds).map((id) => ({
            id,
            view: "glossary",
            label: "용어",
          })),
          ...array(c.securityChecklistIds).map((id) => ({
            id,
            view: "checklists",
            label: "점검",
          })),
        ].map((item, i) => (
          <p key={i}>
            {item.label}: {text(item.id)}
          </p>
        ))}
      </section>
    </div>
  );
}
