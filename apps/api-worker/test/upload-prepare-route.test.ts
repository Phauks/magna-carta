import { env, SELF } from "cloudflare:test";
import { beforeAll, describe, expect, it } from "vitest";
import type { FirmId } from "@magna-carta/identifiers/types";
import { wakeScanEngine } from "../src/files/scan-engine-wake.ts";
import { applyControlPlaneMigrations } from "./support/apply-control-plane-migrations.ts";
import {
  mirrorMemberWithOwnerRole,
  seedCredentialedUser,
  seedFirm,
  signInForSessionCookie,
} from "./support/test-auth.ts";

let firmId: FirmId;

beforeAll(async () => {
  await applyControlPlaneMigrations(env.DB_CONTROL);
  firmId = (
    await seedFirm({ name: "Upload Prepare Test Firm", databaseIdentifier: "DB_FIRM_POOL_1" })
  ).firmId;
});

describe("POST /api/v1/uploads/prepare", () => {
  it("answers 204 at once for a member who may upload", async () => {
    const { userId } = await seedCredentialedUser("upload-prepare-owner@example.com", {
      userName: "Prepare Owner",
      firmId,
    });
    await mirrorMemberWithOwnerRole(userId, "Prepare Owner", firmId);
    const cookie = await signInForSessionCookie("upload-prepare-owner@example.com");
    const response = await SELF.fetch("https://example.com/api/v1/uploads/prepare", {
      method: "POST",
      headers: { cookie },
    });
    expect(response.status).toBe(204);
  });

  it("refuses a member without files:upload", async () => {
    await seedCredentialedUser("upload-prepare-member@example.com", {
      userName: "No Permission",
      firmId,
    });
    const cookie = await signInForSessionCookie("upload-prepare-member@example.com");
    const response = await SELF.fetch("https://example.com/api/v1/uploads/prepare", {
      method: "POST",
      headers: { cookie },
    });
    expect(response.status).toBe(403);
  });
});

describe("wakeScanEngine", () => {
  it("posts to the scan worker's /wake", async () => {
    const seen: string[] = [];
    const scanService = {
      fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
        seen.push(`${init?.method ?? "GET"} ${new URL(String(input)).pathname}`);
        return new Response(null, { status: 202 });
      },
    } as unknown as Fetcher;
    await wakeScanEngine({ SCAN_SERVICE: scanService, TELEMETRY: undefined });
    expect(seen).toEqual(["POST /wake"]);
  });

  it("never throws, whether the binding is missing, refuses or is unreachable", async () => {
    await expect(wakeScanEngine({ SCAN_SERVICE: undefined, TELEMETRY: undefined })).resolves.toBe(
      undefined,
    );
    const refusing = {
      fetch: async () => new Response("no", { status: 503 }),
    } as unknown as Fetcher;
    await expect(wakeScanEngine({ SCAN_SERVICE: refusing, TELEMETRY: undefined })).resolves.toBe(
      undefined,
    );
    const unreachable = {
      fetch: async () => {
        throw new Error("connection refused");
      },
    } as unknown as Fetcher;
    await expect(wakeScanEngine({ SCAN_SERVICE: unreachable, TELEMETRY: undefined })).resolves.toBe(
      undefined,
    );
  });
});
