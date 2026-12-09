// The same question asked earlier in the lesson, for the big screen's
// "before and after" bars (Clark, 9 Dec 2026). The Host provides it for the
// step on screen (lib/hostAnswers.ts earlierAsk); the vote and quiz results in
// SlotRenderer read it and load that step's answers.

import { createContext } from "react";

export type EarlierAskValue = {
  content: { type?: string; options?: unknown; question?: unknown; text?: unknown };
  /** The earlier step's number, from 1. */
  step: number;
} | null;

export const EarlierAskContext = createContext<EarlierAskValue>(null);
