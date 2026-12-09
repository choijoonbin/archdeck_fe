import React from "react";
import { useLearning } from "../../context/LearningContext";
import { GlossaryTooltip } from "./GlossaryTooltip";
// Plain text only: React escapes source text; code, URLs and Markdown links remain untouched.
export function InlineTerms({ text }: { text: string }) {
  const { glossaryTerms } = useLearning();
  const dictionary = new Map<string, string | null>();
  for (const term of glossaryTerms)
    for (const name of [term.term, term.koreanName])
      if (name?.length >= 2) {
        const key = name.toLocaleLowerCase();
        dictionary.set(
          key,
          dictionary.has(key) && dictionary.get(key) !== term.id
            ? null
            : term.id,
        );
      }
  const names = [...dictionary]
    .filter(([, id]) => id)
    .map(([name]) => name)
    .sort((a, b) => b.length - a.length);
  if (!text || !names.length) return <>{text}</>;
  const escaped = names.map((name) =>
    name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  );
  const pattern = new RegExp(escaped.join("|"), "gi");
  const seen = new Set<string>();
  return (
    <>
      {text
        .split(/(```[\s\S]*?```|`[^`]*`|https?:\/\/\S+|\[[^\]]*\]\([^)]*\))/g)
        .map((part, index) => {
          if (/^(`|https?:|\[)/.test(part))
            return <React.Fragment key={index}>{part}</React.Fragment>;
          const result: React.ReactNode[] = [];
          let start = 0;
          for (const match of part.matchAll(pattern)) {
            const offset = match.index!;
            const termId = dictionary.get(match[0].toLocaleLowerCase());
            if (
              !termId ||
              seen.has(termId) ||
              (/[A-Za-z0-9]/.test(match[0][0]) &&
                /[A-Za-z0-9_]/.test(part[offset - 1] || "")) ||
              (/[A-Za-z0-9]/.test(match[0].slice(-1)) &&
                /[A-Za-z0-9_]/.test(part[offset + match[0].length] || ""))
            )
              continue;
            result.push(
              part.slice(start, offset),
              <GlossaryTooltip key={offset} termId={termId}>
                {match[0]}
              </GlossaryTooltip>,
            );
            seen.add(termId);
            start = offset + match[0].length;
          }
          result.push(part.slice(start));
          return <React.Fragment key={index}>{result}</React.Fragment>;
        })}
    </>
  );
}
