import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLearning } from "../../context/LearningContext";
export function GlossaryTooltip({
  termId,
  children,
}: {
  termId: string;
  children?: React.ReactNode;
}) {
  const { glossaryTerms, navigate } = useLearning();
  const term = glossaryTerms.find(
    (g) =>
      g.id.toLowerCase() === termId.toLowerCase() ||
      g.term.toLowerCase() === termId.toLowerCase(),
  );
  const [open, setOpen] = useState(false),
    [position, setPosition] = useState({ top: 0, left: 0, width: 300 });
  const trigger = useRef<HTMLButtonElement>(null),
    popover = useRef<HTMLSpanElement>(null);
  const uid = useId();
  useEffect(() => {
    if (!open) return;
    const rect = trigger.current?.getBoundingClientRect();
    if (rect) {
      const width = Math.min(320, window.innerWidth - 24);
      setPosition({
        width,
        left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)),
        top: Math.min(
          Math.max(12, rect.bottom + 8),
          Math.max(12, window.innerHeight - 260),
        ),
      });
    }
    const outside = (e: PointerEvent) => {
      if (
        !trigger.current?.contains(e.target as Node) &&
        !popover.current?.contains(e.target as Node)
      )
        setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }
    };
    const close = () => setOpen(false);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", key);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);
  if (!term) return <span>{children || termId}</span>;
  return (
    <span className="inline-term">
      <button
        ref={trigger}
        type="button"
        className="term-trigger"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={open ? uid : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        {children || term.term}
      </button>
      {open &&
        createPortal(
          <span
            ref={popover}
            id={uid}
            role="dialog"
            aria-label={`${term.term} 용어 설명`}
            className="term-popover"
            style={{ position: "fixed", ...position, zIndex: 70 }}
          >
            <strong>{term.term}</strong>
            <span>{term.shortDef}</span>
            {term.securityRelevance && <span>{term.securityRelevance}</span>}
            <button
              onClick={() => {
                setOpen(false);
                navigate("glossary", term.id);
              }}
            >
              사전에서 보기
            </button>
            <button
              aria-label="용어 설명 닫기"
              onClick={() => {
                setOpen(false);
                trigger.current?.focus();
              }}
            >
              닫기
            </button>
          </span>,
          document.body,
        )}
    </span>
  );
}
