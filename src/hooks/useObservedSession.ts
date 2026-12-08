import { useEffect, useMemo, useState } from "react";
import { telemetryExpiryDelay } from "../workshopIntensity.mjs";
import type { MiningSessionStatus } from "../components/MiningSetup";

/** Expire a snapshot without fetching data or changing the native lifecycle. */
export function useObservedSession(session: MiningSessionStatus | null, enabled = true) {
  const [expiredSample, setExpiredSample] = useState<MiningSessionStatus | null>(null);
  useEffect(() => {
    const delay = telemetryExpiryDelay(session);
    if (delay === null || !enabled) return;
    const timer = window.setTimeout(() => setExpiredSample(session), delay);
    return () => window.clearTimeout(timer);
  }, [session, enabled]);
  return useMemo(() => {
    const stamp = session?.telemetry?.sampleTimeUnixMs;
    const invalidStamp = session?.telemetry && (typeof stamp !== "number" || !Number.isFinite(stamp) || stamp <= 0 || stamp > Date.now() || Date.now() - stamp > 5000);
    return session?.telemetryFreshness === "fresh" && (session === expiredSample || invalidStamp) ? { ...session, telemetryFreshness: "stale" as const } : session;
  }, [session, expiredSample]);
}
