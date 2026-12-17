import { logOperationFailed } from "@magna-carta/telemetry/operation";
import { createWorkersLogger } from "@magna-carta/telemetry/workers-logger";
import type { Bindings } from "../bindings.ts";

// Ask the scan worker to start its engine before a file reaches it.
//
// The scan engine is not kept running: an idle instance sleeps after ten quiet minutes, because
// holding one resident billed its 4 GiB of memory around the clock. Starting it takes tens of
// seconds (the container boots and clamd loads its signature database), so it is woken when a
// member opens the Upload dialog (POST /api/v1/uploads/prepare). The start then overlaps choosing
// files and sending the bytes instead of following them.
//
// A hint, never a gate. Nothing waits on the engine here and nothing fails when the wake does: the
// scan that follows simply pays the cold start it would have paid anyway, and the ingest queue
// already retries a scan that meets a cold engine. A failure is still reported, through the
// standard pipeline, because a wake that always fails is a slow upload nobody would otherwise see.
export const SCAN_WAKE_OPERATION = "scan-engine-wake";

export async function wakeScanEngine(
  env: Pick<Bindings, "SCAN_SERVICE" | "TELEMETRY">,
): Promise<void> {
  const scanService = env.SCAN_SERVICE;
  if (scanService === undefined) return;
  try {
    const response = await scanService.fetch("http://scan/wake", { method: "POST" });
    if (!response.ok) {
      throw new Error(`scan service answered ${response.status} to a wake`);
    }
  } catch (caught: unknown) {
    logOperationFailed(createWorkersLogger(env.TELEMETRY), SCAN_WAKE_OPERATION, caught);
  }
}
