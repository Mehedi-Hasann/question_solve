"use client";

import React, { useMemo } from "react";
import katex from "katex";
import { parseMathSegments } from "@/lib/math-parser";
import { cn } from "@/lib/utils";

interface MathTextProps {
  text: string | null | undefined;
  className?: string;
}

export function MathText({ text, className }: MathTextProps) {
  const segments = useMemo(() => parseMathSegments(text ?? ""), [text]);

  if (!text) return null;

  return (
    <span className={cn("whitespace-pre-wrap break-words leading-relaxed", className)}>
      {segments.map((seg, idx) => {
        if (seg.type === "text") {
          return <React.Fragment key={idx}>{seg.content}</React.Fragment>;
        }

        const displayMode = seg.type === "display-math";
        const html = katex.renderToString(seg.content, {
          displayMode,
          throwOnError: false,
          strict: false,
          output: "htmlAndMathml",
        });

        return (
          <span
            key={idx}
            className={cn(
              displayMode ? "my-2 block overflow-x-auto py-1" : "inline-block align-baseline px-0.5"
            )}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      })}
    </span>
  );
}
