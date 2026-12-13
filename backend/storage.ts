import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import multer from "multer";
import { HttpError } from "./http";

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 24, fieldSize: 64 * 1024, parts: 26 },
});

export interface StoredAsset {
  path: string;
  url: string;
  mime: string;
  size: number;
}

export interface Storage {
  save(file: Express.Multer.File, purpose: "profile" | "media" | "resume"): Promise<StoredAsset>;
  remove(url: string): Promise<void>;
  sign(path: string, download?: string): Promise<string>;
}

export function assetType(file: Express.Multer.File, pdf = false) {
  const bytes = file.buffer;
  const ascii = (a: number, b: number) => bytes.toString("ascii", a, b);
  const type = pdf
    ? (/^%PDF-1\.[0-7]|^%PDF-2\.0/.test(ascii(0, 8)) && /%%EOF\s*$/.test(ascii(Math.max(0, bytes.length - 1024), bytes.length)) ? ["application/pdf", "pdf"] : null)
    : bytes.length < 16 ? null
      : bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) && ascii(12, 16) === "IHDR" ? ["image/png", "png"]
      : bytes.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex")) && bytes.subarray(-2).equals(Buffer.from("ffd9", "hex")) ? ["image/jpeg", "jpg"]
      : ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP" ? ["image/webp", "webp"]
      : ["GIF87a", "GIF89a"].includes(ascii(0, 6)) && bytes.at(-1) === 0x3b ? ["image/gif", "gif"] : null;
  if (!type || file.mimetype !== type[0]) throw new HttpError(415, pdf ? "Upload a valid PDF." : "Upload a valid PNG, JPEG, WebP, or GIF image.");
  return type as [mime: string, extension: string];
}

export function createStorage(env: NodeJS.ProcessEnv): Storage {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    const unavailable = async (): Promise<never> => { throw new HttpError(503, "File storage is unavailable."); };
    return { save: unavailable, remove: unavailable, sign: unavailable };
  }
  const origin = new URL(env.SUPABASE_URL).origin;
  const bucketName = env.SUPABASE_STORAGE_BUCKET || "portfolio-images";
  const client = createClient(origin, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const publicBucket = client.storage.from(bucketName);
  const privateBucket = client.storage.from(env.SUPABASE_PRIVATE_BUCKET || "portfolio-media");

  return {
    async save(file, purpose) {
      const [mime, extension] = assetType(file, purpose === "resume");
      const path = purpose + "-" + randomUUID() + "." + extension;
      const bucket = purpose === "profile" ? publicBucket : privateBucket;
      const { error } = await bucket.upload(path, file.buffer, { contentType: mime, upsert: false, cacheControl: "3600" });
      if (error) throw new HttpError(502, "File storage could not save the upload.");
      return { path, url: purpose === "profile" ? bucket.getPublicUrl(path).data.publicUrl : "", mime, size: file.size };
    },
    async sign(path, download) {
      if (!/^(media|resume)-[a-f0-9-]+\.(jpg|png|webp|gif|pdf)$/.test(path)) throw new HttpError(404, "File not found.");
      const { data, error } = await privateBucket.createSignedUrl(path, 60, { download });
      if (error || !data) throw new HttpError(502, "File storage could not open the file.");
      return data.signedUrl;
    },
    async remove(value) {
      let path = value;
      let bucket = privateBucket;
      if (URL.canParse(value)) {
        const url = new URL(value);
        const prefix = "/storage/v1/object/public/" + bucketName + "/";
        if (url.origin !== origin || !url.pathname.startsWith(prefix)) return;
        path = url.pathname.slice(prefix.length);
        bucket = publicBucket;
      }
      if (!/^(profile|media|resume)-[a-f0-9-]+\.(jpg|jpeg|png|webp|gif|pdf)$/i.test(path)) return;
      const { error } = await bucket.remove([path]);
      if (error) throw new HttpError(502, "File storage could not remove the upload.");
    },
  };
}
