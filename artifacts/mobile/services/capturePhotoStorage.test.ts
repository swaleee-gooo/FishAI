import assert from "node:assert/strict";

import {
  CAPTURE_PHOTO_BUCKET,
  capturePhotoPath,
  extensionFromContentType,
  extensionFromUri,
  uploadCapturePhoto,
} from "./capturePhotoStorage";

assert.equal(CAPTURE_PHOTO_BUCKET, "fish-ai-catch-photos");
assert.equal(extensionFromContentType("image/jpeg"), "jpg");
assert.equal(extensionFromContentType("image/webp"), "webp");
assert.equal(extensionFromUri("file:///tmp/fish.HEIC?cache=1"), "heic");

const path = capturePhotoPath({
  userId: "user-123",
  capturedAt: "2026-06-01T10:00:00.000Z",
  extension: "jpeg",
});
assert.match(path, /^user-123\/2026\/06\/.+\.jpeg$/);

async function main() {
  const offlineUpload = await uploadCapturePhoto(
    { authUserId: "user-123", authSessionToken: "offline-user-123", authProvider: "offline" },
    { base64: "abc", localUri: "file:///tmp/fish.jpg", contentType: "image/jpeg" },
  );
  assert.deepEqual(offlineUpload, {
    ok: false,
    localUri: "file:///tmp/fish.jpg",
    storagePath: null,
    uploaded: false,
    reason: "offline",
  });

  console.log("capture photo storage tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
