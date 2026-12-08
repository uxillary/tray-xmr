import { useEffect, useRef } from "react";
import { observeResultFeedback } from "../telemetryFoundation.mjs";
import type { MiningSessionStatus } from "../components/MiningSetup";
import type { EmberEvent } from "../emberStream.mjs";

/** App-owned consumption point for future T03 reactions. No historical replay. */
export function useResultFeedback(events: EmberEvent[], session: MiningSessionStatus | null, unavailable: boolean) {
  const cursor = useRef<string | null>(null);
  const feedback = useRef<EmberEvent[]>([]);
  useEffect(() => {
    const next = observeResultFeedback(cursor.current, events, session, { unavailable });
    cursor.current = next.cursor;
    feedback.current = next.feedback;
  }, [events, session, unavailable]);
  return feedback;
}
