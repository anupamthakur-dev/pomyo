/** Product thresholds, expressed in milliseconds. */
export const CLOCK_POLICY = {
  maxRoundTripMs: 2000,
  serverAnchorMaxAgeMs: 60000,
} as const;

export interface ClockSample {
  monotonicMs: number;
}

export interface ServerTimeBounds {
  earliestMs: number;
  latestMs: number;
}

/**
 * Endpoint timestamps the response during the request. At receipt, true server
 * time is within [server timestamp, timestamp + round trip], subject to server
 * clock accuracy. Keep both bounds instead of assuming symmetric latency.
 */
export function serverBounds(
  timestamp: number,
  sent: ClockSample,
  received: ClockSample,
): ServerTimeBounds | null {
  const rtt = received.monotonicMs - sent.monotonicMs;
  if (!Number.isFinite(timestamp) || timestamp <= 0 || !Number.isFinite(rtt)
      || rtt < 0 || rtt > CLOCK_POLICY.maxRoundTripMs) return null;
  return { earliestMs: timestamp, latestMs: timestamp + rtt };
}
