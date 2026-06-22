import * as Minio from "minio";
import { logger } from "./logger";

const endpoint = process.env.MINIO_ENDPOINT || "localhost";
const port = parseInt(process.env.MINIO_PORT || "9000", 10);
const useSSL = process.env.MINIO_USE_SSL === "true";
const accessKey = process.env.MINIO_ACCESS_KEY || "storypilot";
const secretKey = process.env.MINIO_SECRET_KEY || "storypilot_secret_key";
const region = process.env.MINIO_REGION || "auto";
export const BUCKET_NAME = process.env.MINIO_BUCKET || "storypilot-assets";

export const minioClient = new Minio.Client({
  endPoint: endpoint,
  port,
  useSSL,
  accessKey,
  secretKey,
  region,
});

export async function ensureBucket(): Promise<void> {
  try {
    const exists = await minioClient.bucketExists(BUCKET_NAME);
    if (!exists) {
      await minioClient.makeBucket(BUCKET_NAME);
      logger.info(`Created MinIO bucket: ${BUCKET_NAME}`);
    }
  } catch (error) {
    logger.error("Failed to ensure MinIO bucket", { error });
    throw error;
  }
}

export async function uploadFile(
  key: string,
  buffer: Buffer,
  contentType: string,
  metadata?: Record<string, string>
): Promise<string> {
  await ensureBucket();
  await minioClient.putObject(BUCKET_NAME, key, buffer, buffer.length, {
    "Content-Type": contentType,
    ...metadata,
  });
  const publicUrl = process.env.MINIO_PUBLIC_URL || `http://${endpoint}:${port}`;
  return `${publicUrl}/${BUCKET_NAME}/${key}`;
}

export async function getFile(key: string): Promise<Buffer> {
  const stream = await minioClient.getObject(BUCKET_NAME, key);
  const chunks: Buffer[] = [];
  return new Promise((resolve, reject) => {
    stream.on("data", (chunk) => chunks.push(chunk));
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", reject);
  });
}

export async function deleteFile(key: string): Promise<void> {
  await minioClient.removeObject(BUCKET_NAME, key);
}

export function getPublicUrl(key: string): string {
  const publicUrl = process.env.MINIO_PUBLIC_URL || `http://${endpoint}:${port}`;
  return `${publicUrl}/${BUCKET_NAME}/${key}`;
}

export default minioClient;
