import type { OpenAPIHono } from "@hono/zod-openapi";
import type { Bindings } from "../../../bindings.ts";
import { wakeScanEngine } from "../../../files/scan-engine-wake.ts";
import type { Chokepoint } from "../../chokepoint/chokepoint.ts";
import type { AppVariables } from "../../chokepoint/ports.ts";
import { chokepointMiddleware } from "../../chokepoint/register.ts";
import { Problem } from "../../contracts/problem.ts";
import { runInBackground } from "../../deferred-work.ts";
import { defineOpenAPIRoute, type RouteMeta } from "../../contracts/route-meta.ts";

// Called when a member opens the Upload dialog, before any file is chosen. It starts the malware
// scan engine, which sleeps when nobody is uploading, so that it is ready by the time the first
// file arrives (src/files/scan-engine-wake.ts says why it sleeps). Nothing is read or written for
// the firm, so the route is not audited and carries no idempotency key; it answers at once and the
// wake runs behind the response.
const prepareUploadMeta: RouteMeta = {
  operationId: "uploads.prepare",
  surface: "app",
  authenticated: true,
  permission: "files:upload",
  // A files:* capability governs matter-rooted file objects, even where no matter is named yet.
  resource: "matter",
  audited: false,
  idempotency: "optional",
  rateLimit: "default",
};

const prepareUploadRoute = defineOpenAPIRoute(prepareUploadMeta, {
  method: "post",
  path: "/api/v1/uploads/prepare",
  description:
    "Gets the server ready for an upload the member is about to make: starts the malware scan " +
    "engine, which sleeps while nobody is uploading, so a file is checked without waiting for it " +
    "to start. Answers at once; nothing is stored.",
  responses: {
    204: { description: "The engine has been asked to start" },
    401: {
      description: "No valid session",
      content: { "application/problem+json": { schema: Problem } },
    },
    403: {
      description: "The session member lacks files:upload",
      content: { "application/problem+json": { schema: Problem } },
    },
    429: {
      description: "Rate limit exceeded",
      content: { "application/problem+json": { schema: Problem } },
    },
  },
});

export function registerUploadPrepareRoute(
  app: OpenAPIHono<{ Bindings: Bindings; Variables: AppVariables }>,
  chokepoint: Chokepoint,
): void {
  app.openapi(
    { ...prepareUploadRoute, middleware: chokepointMiddleware(chokepoint, prepareUploadRoute) },
    (c) => {
      runInBackground(c, wakeScanEngine(c.env));
      return c.body(null, 204);
    },
  );
}
