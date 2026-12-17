/*
 * Tell the server an upload is coming, so the malware scan engine can start before the first file
 * reaches it.
 *
 * The engine sleeps while nobody is uploading and takes tens of seconds to start. Asked when the
 * Upload dialog opens, that start overlaps the member choosing files and the bytes travelling to
 * storage, instead of leaving a just-uploaded file at "Checking the file" while it happens.
 *
 * A hint and nothing more. Nothing waits on it and nothing on screen depends on its answer: if it
 * fails, the scan that follows starts the engine itself, a little later.
 */
import { uploadsPrepare } from "@magna-carta/api-client";

export function prepareForUpload(): void {
  void uploadsPrepare().catch(() => undefined);
}
