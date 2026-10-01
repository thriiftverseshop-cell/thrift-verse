import type { ReactNode } from "react";

export type NoticeTone = "error" | "warning" | "success" | "info" | "neutral";

export interface NoticeCardProps {
  tone: NoticeTone;
  title: string;
  /** Short sentences under the title; empty strings are skipped. */
  lines?: string[];
  /** Extra content (photos, a note from the team). */
  children?: ReactNode;
}
