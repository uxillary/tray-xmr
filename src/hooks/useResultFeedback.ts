import { createContext, useContext, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { initialVisualFeedback, observeVisualFeedback, visibleFeedback, type VisualPulse } from "../livingTelemetry.mjs";
import type { MiningSessionStatus } from "../components/MiningSetup";
import type { EmberEvent } from "../emberStream.mjs";

export const ResultFeedbackContext = createContext<VisualPulse | null>(null);
export const useSharedFeedback = () => useContext(ResultFeedbackContext);

/** Resume only the remaining cue on remount instead of restarting it. */
export function useFeedbackStyle(pulse: VisualPulse | null): CSSProperties | undefined {
  // A poll must not advance the negative delay again on an already playing cue.
  return useMemo(() => pulse ? { "--feedback-delay": `${Math.min(0, pulse.startedAt - Date.now())}ms` } as CSSProperties : undefined, [pulse?.id]);
}

export function useResultFeedback(events: EmberEvent[], session: MiningSessionStatus | null, unavailable: boolean, surface: string) {
  const controller = useRef(initialVisualFeedback());
  const [state, setState] = useState(controller.current);
  const [visible, setVisible] = useState(() => document.visibilityState === "visible");
  useEffect(() => {
    const update = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  useEffect(() => {
    controller.current = observeVisualFeedback(controller.current, events, session, { unavailable, visible, surface });
    setState(controller.current);
  }, [events, session, unavailable, visible, surface]);
  useEffect(() => {
    if (!state.pulse) return;
    const timer = window.setTimeout(() => {
      controller.current = { ...controller.current, pulse: null };
      setState(controller.current);
    }, Math.max(0, state.pulse.expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [state.pulse]);
  return { pulse: visibleFeedback(state, session, { unavailable, visible, surface }), visible };
}
