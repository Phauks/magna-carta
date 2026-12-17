// Wake the primary scan shard ahead of a scan, without waiting for it to be ready.
//
// The engine is not kept resident: an idle instance sleeps after the container's sleepAfter, and a
// cold start (container boot plus clamd loading its signature database) takes tens of seconds. The
// app worker therefore asks for a wake when a member opens the Upload dialog, so the boot overlaps
// the member choosing files and the bytes travelling to storage instead of following them. The interactive ingest lane scans on the primary shard
// (scan-shard.ts), so that is the one woken.
//
// `start()` resolves once the start has been issued, not when clamd is listening, so the wake
// answers at once and the boot carries on inside the instance. On a running instance it is a no-op
// apart from counting as activity, which restarts its sleep timer.
export interface WakeableContainer {
  start(): Promise<void>;
}

export const SCAN_WAKE_PATH = "/wake";

// The wake's answer: 202 whatever happens, because the caller is a background hint from the app
// worker and has nothing to do with a failure. A start that fails is logged by the runtime and the
// scan that follows simply pays the cold start it would have paid anyway.
export function wakeContainer(
  container: WakeableContainer,
  waitUntil: (promise: Promise<unknown>) => void,
): Response {
  waitUntil(container.start().catch(() => undefined));
  return new Response(null, { status: 202 });
}
