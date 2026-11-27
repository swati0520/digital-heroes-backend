import fs from "fs/promises";
import path from "path";
import { createReadStream } from "fs";
import { uploadRoot } from "../middleware/upload.js";
import mongoose from "mongoose";

const productionRoot = path.resolve(uploadRoot, "production");
const allowedExtensions = new Set([".pdf", ".png", ".jpg", ".jpeg", ".csv", ".svg"]);

export const resolveProductionFilePath = (productionId, storageKey) => {
  if (!mongoose.isValidObjectId(productionId) || typeof storageKey !== "string") throw new Error("Invalid file reference");
  const parts = storageKey.split(/[\\/]/);
  if (parts.length !== 2 || parts[0] !== String(productionId) || parts[1] !== path.basename(parts[1]) ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(pdf|png|jpe?g|csv|svg)$/i.test(parts[1])) {
    throw new Error("Invalid file reference");
  }
  const extension = path.extname(parts[1]).toLowerCase();
  if (!allowedExtensions.has(extension)) throw new Error("Invalid file reference");
  const resolved = path.resolve(productionRoot, ...parts);
  if (!resolved.startsWith(`${productionRoot}${path.sep}`)) throw new Error("Invalid file reference");
  return resolved;
};

export const validateFileSize = (size) => Number.isSafeInteger(size) && size > 0 && size <= 20 * 1024 * 1024;

export const validateFileSignature = async (filePath, extension) => {
  const handle = await fs.open(filePath, "r");
  try {
    const buffer = Buffer.alloc(8192);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    const content = buffer.subarray(0, bytesRead);
    if (extension === ".pdf") return content.subarray(0, 5).toString("ascii") === "%PDF-";
    if (extension === ".png") return content.length >= 8 && content.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    if (extension === ".jpg" || extension === ".jpeg") return content.length >= 3 && content[0] === 0xff && content[1] === 0xd8 && content[2] === 0xff;
    if (extension === ".svg") {
      const text = content.toString("utf8").replace(/^\uFEFF/, "").trimStart();
      return /^(?:<\?xml[\s\S]*?\?>\s*)?<svg(?:\s|>)/i.test(text);
    }
    if (extension === ".csv") return content.length > 0 && !content.includes(0) && !content.toString("utf8").includes("\uFFFD");
    return false;
  } finally {
    await handle.close();
  }
};

export const removeProductionFile = async (productionId, storageKey) => {
  const filePath = resolveProductionFilePath(productionId, storageKey);
  try {
    await fs.unlink(filePath);
    return true;
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
};

export const openProductionFile = (productionId, storageKey) =>
  createReadStream(resolveProductionFilePath(productionId, storageKey));

export const productionFileExists = async (productionId, storageKey) => {
  try {
    await fs.access(resolveProductionFilePath(productionId, storageKey));
    return true;
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
};
