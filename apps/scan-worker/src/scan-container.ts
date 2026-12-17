import { Container } from "@cloudflare/containers";

// The malware-scan Container — a long-lived clamd daemon + the Rust scan service.
// Its default fetch() proxies to the Rust service on :8080. Nothing keeps an instance resident: the app
// worker wakes the primary shard when a member opens Upload (src/scan-wake.ts), and an instance sleeps
// after ten quiet minutes, so the 4 GiB instance bills while members are uploading, not around the clock. Untrusted bytes never reach the
// network: the container runs with outbound networking disabled (enableInternet = false).
export class ScanContainer extends Container {
  override defaultPort = 8080;
  override requiredPorts = [8080];
  override sleepAfter = "10m"; // long enough to span a working session of uploads, short enough not to idle
  override enableInternet = false; // the container processes untrusted bytes — no egress
  override pingEndpoint = "ready";
}
