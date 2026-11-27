import multer from "multer";
import path from "path";
import fs from "fs";
import { randomUUID } from "crypto";
import { fileURLToPath } from "url";
import mongoose from "mongoose";

export const uploadRoot = path.resolve(fileURLToPath(new URL("../uploads/", import.meta.url)));
export const MAX_PRODUCTION_FILE_SIZE = 20 * 1024 * 1024;

const supportedTypes = {
  ".pdf": ["application/pdf"],
  ".png": ["image/png"],
  ".jpg": ["image/jpeg"],
  ".jpeg": ["image/jpeg"],
  ".csv": ["text/csv", "application/csv", "application/vnd.ms-excel"],
  ".svg": ["image/svg+xml"],
};

export const productionFileFilter = (req, file, cb) => {
  const extension = path.extname(file.originalname || "").toLowerCase();
  const mimeTypes = supportedTypes[extension];
  if (!mimeTypes) return cb(new Error("Unsupported file type. Use PDF, PNG, JPEG, CSV or SVG."));
  if (!mimeTypes.includes(file.mimetype)) return cb(new Error("File extension and MIME type do not match a supported format."));
  cb(null, true);
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const productionId = req.params?.productionId;
    if (!mongoose.isValidObjectId(productionId)) return cb(new Error("Valid production ID is required"));
    const destination = path.resolve(uploadRoot, "production", String(productionId));
    if (!destination.startsWith(`${path.resolve(uploadRoot, "production")}${path.sep}`)) {
      return cb(new Error("Invalid production storage location"));
    }
    fs.mkdir(destination, { recursive: true }, (error) => cb(error, destination));
  },
  filename: (req, file, cb) => cb(null, `${randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
});

export const productionUpload = multer({
  storage,
  fileFilter: productionFileFilter,
  limits: { fileSize: MAX_PRODUCTION_FILE_SIZE, files: 1 },
});

export const receiveProductionFile = (req, res, next) => {
  productionUpload.single("file")(req, res, (error) => {
    if (!error) return next();
    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ success: false, message: "File exceeds the 20 MB size limit" });
    }
    return res.status(400).json({ success: false, message: error.message || "Invalid file upload" });
  });
};
