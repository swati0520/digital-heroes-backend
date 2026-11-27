
import mongoose from "mongoose";
import Production from "../models/Production.js";
import Order from "../models/Order.js";
import path from "path";
import {
  removeProductionFile,
  openProductionFile,
  productionFileExists,
  validateFileSignature,
  validateFileSize,
} from "../services/productionFileStorage.js";

const fileTypeByExtension = {
  ".pdf": "PDF", ".png": "PNG", ".jpg": "JPEG", ".jpeg": "JPEG",
  ".csv": "CSV", ".svg": "SVG",
};

export const validateProductionFileParent = async (req, res, next) => {
  try {
    const { productionId, orderId } = req.params;
    if (productionId !== undefined && !mongoose.isValidObjectId(productionId)) {
      return res.status(400).json({ success: false, message: "Valid production ID is required" });
    }
    if (orderId !== undefined && !mongoose.isValidObjectId(orderId)) {
      return res.status(400).json({ success: false, message: "Valid order ID is required" });
    }

    const production = productionId
      ? await Production.findById(productionId)
      : await Production.findOne({ order: orderId });
    if (!production) return res.status(404).json({ success: false, message: "Production record not found" });

    const order = await Order.findById(production.order);
    if (!order || (orderId && String(order._id) !== String(orderId))) {
      return res.status(404).json({ success: false, message: "Associated order not found" });
    }
    req.production = production;
    req.productionOrder = order;
    next();
  } catch (error) { next(error); }
};

const fileMetadata = (file) => ({
  id: file._id,
  fileName: file.fileName,
  fileUrl: file.fileUrl,
  fileType: file.fileType,
  contentType: file.contentType,
  size: file.size,
  generatedAt: file.generatedAt,
  uploadedBy: file.uploadedBy,
});

export const uploadProductionFile = async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: "A file is required" });
    const extension = path.extname(req.file.originalname).toLowerCase();
    const key = `${req.production._id}/${path.basename(req.file.filename)}`;
    let signatureIsValid = false;
    try {
      signatureIsValid = validateFileSize(req.file.size) && await validateFileSignature(req.file.path, extension);
    } catch (error) {
      await removeProductionFile(req.production._id, key);
      if (error.code === "ENOENT") return res.status(400).json({ success: false, message: "Uploaded file is unavailable" });
      throw error;
    }
    if (!signatureIsValid) {
      await removeProductionFile(req.production._id, key);
      return res.status(400).json({ success: false, message: "File content does not match the selected supported format" });
    }

    const safeOriginalName = path.basename(req.file.originalname).replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 180) || req.file.filename;
    const metadata = {
      fileName: safeOriginalName,
      storageKey: key,
      fileUrl: "",
      fileType: fileTypeByExtension[extension],
      contentType: req.file.mimetype,
      size: req.file.size,
      generatedAt: new Date(),
      uploadedBy: req.user._id,
    };
    req.production.productionFiles.push(metadata);
    const savedFile = req.production.productionFiles[req.production.productionFiles.length - 1];
    savedFile.fileUrl = `/api/production/${req.production._id}/files/${savedFile._id}/download`;
    try {
      await req.production.save();
    } catch (error) {
      req.production.productionFiles.pop();
      await removeProductionFile(req.production._id, key).catch(() => {});
      throw error;
    }
    return res.status(201).json({ success: true, message: "Production file uploaded successfully", data: fileMetadata(savedFile) });
  } catch (error) { next(error); }
};

export const listProductionFiles = async (req, res) => {
  const files = req.production.productionFiles.map(fileMetadata);
  return res.status(200).json({ success: true, total: files.length, data: files });
};

export const downloadProductionFile = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.fileId)) return res.status(400).json({ success: false, message: "Valid file ID is required" });
    const file = req.production.productionFiles.id(req.params.fileId);
    if (!file || !file.storageKey) return res.status(404).json({ success: false, message: "Production file not found" });
    if (!(await productionFileExists(req.production._id, file.storageKey))) return res.status(404).json({ success: false, message: "Production file not found" });

    res.set({
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(path.basename(file.fileName))}`,
      "X-Content-Type-Options": "nosniff",
    });
    const stream = openProductionFile(req.production._id, file.storageKey);
    stream.on("error", (error) => {
      if (error.code === "ENOENT" && !res.headersSent) return res.status(404).json({ success: false, message: "Production file not found" });
      if (!res.headersSent) return next(error);
      res.destroy(error);
    });
    stream.pipe(res);
  } catch (error) { next(error); }
};

export const deleteProductionFile = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.fileId)) return res.status(400).json({ success: false, message: "Valid file ID is required" });
    const file = req.production.productionFiles.id(req.params.fileId);
    if (!file || !file.storageKey) return res.status(404).json({ success: false, message: "Production file not found" });
    // Keep metadata intact if physical storage deletion fails.
    await removeProductionFile(req.production._id, file.storageKey);
    req.production.productionFiles.pull(req.params.fileId);
    await req.production.save();
    return res.status(200).json({ success: true, message: "Production file deleted successfully" });
  } catch (error) { next(error); }
};

// Create Production
export const createProduction = async (req, res, next) => {
  try {
    const { orderId } = req.body;

    if (!mongoose.isValidObjectId(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Valid order ID is required",
      });
    }

    const order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    const production = await Production.create({
      order: orderId,
      notes: req.body.notes || "",
      stageHistory: [
        {
          stage: "pending",
          changedBy: req.user._id,
          remarks: "Production created",
        },
      ],
    });

    res.status(201).json({
      success: true,
      message: "Production created successfully",
      data: production,
    });
  } catch (error) {
    next(error);
  }
};

// Get All Productions
export const getProductions = async (req, res, next) => {
  try {
    const productions = await Production.find()
      .populate({
        path: "order",
        populate: [
          {
            path: "customer",
            select: "name email",
          },
          {
            path: "product",
            select: "name image description category",
          },
        ],
      })
      .populate("assignedTo")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      total: productions.length,
      data: productions,
    });
  } catch (error) {
    next(error);
  }
};

// Get Single Production
export const getProduction = async (req, res, next) => {
  try {
    const production = await Production.findById(req.params.id)
      .populate({
        path: "order",
        populate: [
          {
            path: "customer",
            select: "name email",
          },
          {
            path: "product",
            select: "name image description category",
          },
        ],
      })
      .populate("assignedTo");

    if (!production) {
      return res.status(404).json({
        success: false,
        message: "Production not found",
      });
    }

    res.status(200).json({
      success: true,
      data: production,
    });
  } catch (error) {
    next(error);
  }
};

// Update Production
export const updateProduction = async (req, res, next) => {
  try {
    const {
      assignedTo,
      status,
      notes,
    } = req.body;

    if (Object.prototype.hasOwnProperty.call(req.body, "productionFiles")) {
      return res.status(400).json({ success: false, message: "Use the production file upload and delete endpoints to manage files" });
    }

    const production = await Production.findById(req.params.id);

    if (!production) {
      return res.status(404).json({
        success: false,
        message: "Production not found",
      });
    }

    if (assignedTo !== undefined) production.assignedTo = assignedTo;
    if (notes !== undefined) production.notes = notes;

    if (status !== undefined && status !== production.status) {
      const stageMap = {
        pending: "quote",
        artwork: "artwork",
        proof: "proof",
        approved: "proof",
        "in-production": "production",
        completed: "completed",
      };

      production.status = status;

      production.stageHistory.push({
        stage: status,
        changedBy: req.user._id,
        remarks: notes || `Status changed to ${status}`,
      });

      if (stageMap[status]) {
        await Order.findByIdAndUpdate(production.order, {
          productionStage: stageMap[status],
        });
      }

      if (status === "pending" || status === "artwork") {
        production.startedAt = production.startedAt || new Date();
      }

      if (status === "completed") {
        production.completedAt = new Date();

        await Order.findByIdAndUpdate(production.order, {
          orderStatus: "completed",
          completedAt: new Date(),
        });
      }
    }

    await production.save();

    res.status(200).json({
      success: true,
      message: "Production updated successfully",
      data: production,
    });
  } catch (error) {
    next(error);
  }
};
