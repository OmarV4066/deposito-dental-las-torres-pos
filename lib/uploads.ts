import path from "node:path";

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const DEFAULT_UPLOADS_ROOT = path.join(
  /*turbopackIgnore: true*/ process.cwd(),
  "public",
  "uploads",
  "users"
);

export function avatarExtensionForType(type: string) {
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";
  if (type === "image/gif") return "gif";
  return "jpg";
}

export function sanitizeUploadSegment(value: string) {
  return String(value || "").replace(/[^a-zA-Z0-9_-]/g, "_");
}

export function getUploadsRoot() {
  return process.env.UPLOADS_DIR || DEFAULT_UPLOADS_ROOT;
}

export function getUserAvatarPaths(userId: string, filename: string) {
  const safeUserId = sanitizeUploadSegment(userId);
  const extension = path.extname(filename).replace(/[^a-zA-Z0-9.]/g, "") || ".webp";
  const basename = path.basename(filename, path.extname(filename));
  const safeFilename = `${sanitizeUploadSegment(basename)}${extension}`;
  const uploadsRoot = getUploadsRoot();
  return {
    directory: path.join(/*turbopackIgnore: true*/ uploadsRoot, safeUserId),
    absolutePath: path.join(
      /*turbopackIgnore: true*/ uploadsRoot,
      safeUserId,
      safeFilename
    ),
    publicUrl: `/uploads/users/${safeUserId}/${safeFilename}`,
  };
}
