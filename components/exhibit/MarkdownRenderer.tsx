"use client";

import React, { useMemo } from "react";
import { marked } from "marked";

export interface MarkdownRendererProps {
  content: string;
  className?: string;
}

export function MarkdownRenderer({ content, className = "" }: MarkdownRendererProps) {
  const html = useMemo(() => {
    if (!content) return "";
    return marked.parse(content, {
      breaks: true,
      gfm: true,
    }) as string;
  }, [content]);

  return (
    <div
      className={`archival-prose max-w-none font-serif text-stone-700 leading-relaxed [&_p]:mb-4 [&_p:last-child]:mb-0 [&_strong]:font-bold [&_strong]:text-stone-900 [&_em]:italic [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-2 [&_blockquote]:border-[#F22C85] [&_blockquote]:pl-4 [&_blockquote]:italic ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
