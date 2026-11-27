
import fs from "node:fs/promises";
import Design from "../models/Design.js";
import mongoose from "mongoose";
import {
  exportDesignPDF,
  exportDesignPNG,
} from "../services/designExportService.js";

const sendExport = async (req, res, next, exportFunction) => {
  let generatedFile;

  try {
    if (!mongoose.isValidObjectId(req.params.designId)) {
      return res.status(400).json({ success: false, message: "Valid design ID is required" });
    }

    const filter = {
      _id: req.params.designId,
      ...(req.user.role === "admin" ? {} : { customer: req.user._id }),
    };
    const design = await Design.findOne(filter);

    if (!design) {
      return res.status(404).json({
        success: false,
        message: "Design not found",
      });
    }

    generatedFile = await exportFunction(design);

    return res.download(
      generatedFile.filePath,
      generatedFile.filename,
      async (error) => {
        await fs.rm(generatedFile.filePath, { force: true }).catch(() => {});

        if (error && !res.headersSent) {
          next(error);
        }
      }
    );
  } catch (error) {
    if (generatedFile?.filePath) {
      await fs.rm(generatedFile.filePath, { force: true }).catch(() => {});
    }

    next(error);
  }
};

export const exportDesignAsPDF = (req, res, next) =>
  sendExport(req, res, next, exportDesignPDF);

export const exportDesignAsPNG = (req, res, next) =>
  sendExport(req, res, next, exportDesignPNG);
