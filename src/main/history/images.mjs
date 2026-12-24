import { imageSize } from "image-size";

// Mirror the local Codex context estimator in context_manager/history.rs.
export const DEFAULT_IMAGE_TOKENS = 1844;
const MAX_PATCHES = 10_000;
const MAX_PREVIEW_PIXELS = 20_000_000;
const MAX_ENCODED_LENGTH = 16 * 1024 * 1024;
const DATA_URL = /^data:image\/(?:png|jpe?g|webp|gif);base64,/i;

export function isImagePart(part) {
  return part?.type === "input_image" || part?.type === "image_url";
}

function imageData(part) {
  const generated = part.type === "image_generation_call";
  const value = generated ? part.result : part.image_url?.url ?? part.image_url;
  if (typeof value !== "string") return;
  const prefix = DATA_URL.exec(value);
  if (prefix) return value.slice(prefix[0].length);
  // Native generation results contain bare base64. Never resolve paths or URLs.
  if (generated && !value.includes(":")) return value;
}

function dimensions(data) {
  if (!data) return;
  try {
    // Only inspect a bounded header during scans, including for large images.
    const info = imageSize(Buffer.from(data.slice(0, 128 * 1024), "base64"));
    if (["png", "jpg", "webp", "gif"].includes(info.type) && info.width && info.height) return info;
  } catch {
    // An incomplete header must not prevent opening a conversation.
  }
}

export function imageTokens(part) {
  if (part.detail !== "original") return DEFAULT_IMAGE_TOKENS;
  const size = dimensions(imageData(part));
  if (!size) return part.file_id ? MAX_PATCHES : DEFAULT_IMAGE_TOKENS;
  return Math.min(MAX_PATCHES, Math.ceil(size.width / 32) * Math.ceil(size.height / 32));
}

// Keep mixed tool text readable without serializing images into preview or search text.
export function entryMedia(entry, item) {
  if (entry.kind === "tool-activity" && item?.type === "image_generation_call" && item.result) {
    return { parts: [item], text: entry.text };
  }
  const parts = [];
  const text = [];
  function visit(value) {
    if (isImagePart(value)) parts.push(value);
    else if (Array.isArray(value)) value.forEach(visit);
    else if (value && typeof value === "object") {
      const children = value.content ?? value.content_items ?? value.items;
      if (typeof value.text === "string") text.push(value.text);
      else if (!children) text.push(JSON.stringify(value, null, 2));
      if (children) visit(children);
    } else if (typeof value === "string") text.push(value);
  }
  if (entry.kind === "message-part") visit(item?.content?.[entry.contentPartIndex]);
  else if (entry.structuredOutput) visit(item?.output);
  if (parts.length) return { parts, text: text.join("\n\n") };
}

// Only the requested entry gets decoded. Return a small, re-encoded raster
// without the original file metadata, source URL or encrypted fields.
export async function thumbnail(part) {
  try {
    const data = imageData(part);
    if (!data || data.length > MAX_ENCODED_LENGTH) return null;
    const size = dimensions(data);
    if (!size || size.width * size.height > MAX_PREVIEW_PIXELS) return null;
    const { default: sharp } = await import("sharp");
    const bytes = await sharp(Buffer.from(data, "base64"), { limitInputPixels: MAX_PREVIEW_PIXELS })
      .autoOrient()
      .resize(360, 240, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
    return "data:image/webp;base64," + bytes.toString("base64");
  } catch {
    return null;
  }
}
