import { describe, expect, it } from "vitest";
import { wakeContainer } from "../src/scan-wake.ts";

describe("wakeContainer", () => {
  it("starts the container in the background and answers 202 at once", async () => {
    let started = 0;
    const pending: Promise<unknown>[] = [];
    const response = wakeContainer(
      {
        start: async () => {
          started += 1;
        },
      },
      (promise) => pending.push(promise),
    );
    expect(response.status).toBe(202);
    expect(pending).toHaveLength(1);
    await Promise.all(pending);
    expect(started).toBe(1);
  });

  it("swallows a failed start, so the background promise never rejects", async () => {
    const pending: Promise<unknown>[] = [];
    const response = wakeContainer(
      {
        start: async () => {
          throw new Error("no capacity");
        },
      },
      (promise) => pending.push(promise),
    );
    expect(response.status).toBe(202);
    await expect(Promise.all(pending)).resolves.toBeDefined();
  });
});
