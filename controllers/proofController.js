
import mongoose from "mongoose";
import Proof from "../models/Proof.js";
import Order from "../models/Order.js";
import Production from "../models/Production.js";
import path from "path";
import { productionFileExists, openProductionFile } from "../services/productionFileStorage.js";

// Create Proof (Admin)
export const createProof = async (req, res, next) => {
  try {
    const { orderId, version, fileUrl, productionFileId } = req.body;

    if (!mongoose.isValidObjectId(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Valid order ID is required",
      });
    }
    if (productionFileId !== undefined && !mongoose.isValidObjectId(productionFileId)) {
      return res.status(400).json({ success: false, message: "Valid production file ID is required" });
    }

    const order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    const production = await Production.findOne({ order: order._id });
    if (!production) return res.status(400).json({ success: false, message: "Create a production record before creating a proof" });
    const sourceFile = productionFileId
      ? production.productionFiles.id(productionFileId)
      : production.productionFiles.find((file) => file.fileUrl === fileUrl);
    if (!sourceFile?.storageKey || !sourceFile.fileUrl || !(await productionFileExists(production._id, sourceFile.storageKey))) {
      return res.status(400).json({ success: false, message: "Proof must reference an existing file attached to this order's production record" });
    }

    const previousProof = await Proof.findOne({ order: order._id }).sort({ version: -1 });
    const expectedVersion = (previousProof?.version || 0) + 1;
    const proofVersion = version === undefined ? expectedVersion : Number(version);
    if (!Number.isInteger(proofVersion) || proofVersion !== expectedVersion) {
      return res.status(409).json({ success: false, message: `Next proof version must be ${expectedVersion}` });
    }

    const proof = new Proof({
      order: order._id,
      customer: order.customer,
      version: proofVersion,
      fileUrl: "",
      sourceFileId: sourceFile._id,
      approvalLog: [{ action: "created", performedBy: req.user._id }],
    });
    proof.fileUrl = `/api/proofs/${proof._id}/file`;
    await proof.save();

    res.status(201).json({
      success: true,
      message: "Proof created successfully",
      data: proof,
    });
  } catch (error) {
    next(error);
  }
};

export const downloadProofFile = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Valid proof ID is required" });
    const proof = await Proof.findOne({
      _id: req.params.id,
      ...(req.user.role === "admin" ? {} : { customer: req.user._id }),
    });
    if (!proof) return res.status(404).json({ success: false, message: "Proof not found" });

    const production = await Production.findOne({ order: proof.order });
    const sourceFile = production?.productionFiles.id(proof.sourceFileId);
    if (!production || !sourceFile?.storageKey || !(await productionFileExists(production._id, sourceFile.storageKey))) {
      return res.status(404).json({ success: false, message: "Proof file not found" });
    }

    res.set({
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(path.basename(sourceFile.fileName))}`,
      "X-Content-Type-Options": "nosniff",
    });
    const stream = openProductionFile(production._id, sourceFile.storageKey);
    stream.on("error", (error) => {
      if (error.code === "ENOENT" && !res.headersSent) return res.status(404).json({ success: false, message: "Proof file not found" });
      if (!res.headersSent) return next(error);
      res.destroy(error);
    });
    stream.pipe(res);
  } catch (error) { next(error); }
};

// Get All Proofs
export const getProofs = async (req, res, next) => {
  try {
    const filter =
      req.user.role === "admin" ? {} : { customer: req.user._id };

    const proofs = await Proof.find(filter)
      .populate("order")
      .populate("customer", "name email")
      .populate("approvalLog.performedBy", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      total: proofs.length,
      data: proofs,
    });
  } catch (error) {
    next(error);
  }
};


// Get Single Proof
export const getProof = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Valid proof ID is required" });
    const filter = { _id: req.params.id };

    if (req.user.role !== "admin") {
      filter.customer = req.user._id;
    }

    const proof = await Proof.findOne(filter)
      .populate("order")
      .populate("customer", "name email")
      .populate("approvalLog.performedBy", "name email");

    if (!proof) {
      return res.status(404).json({
        success: false,
        message: "Proof not found",
      });
    }

    res.status(200).json({
      success: true,
      data: proof,
    });
  } catch (error) {
    next(error);
  }
};

// Customer Review Proof
export const updateProof = async (req, res, next) => {
  let session;
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Valid proof ID is required" });
    const { status, customerComment } = req.body;
    const isAdmin = req.user.role === "admin";
    if (customerComment !== undefined && (typeof customerComment !== "string" || customerComment.length > 2000)) {
      return res.status(400).json({ success: false, message: "Proof comment must be a string of at most 2000 characters" });
    }
    const allowedStatuses = isAdmin
      ? ["pending", "approved", "changes-requested", "rejected"]
      : ["approved", "changes-requested"];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid proof status",
      });
    }

    session = await mongoose.startSession();
    let updatedProof;
    await session.withTransaction(async () => {
      const proofFilter = {
        _id: req.params.id,
        ...(isAdmin ? {} : { customer: req.user._id, status: "pending" }),
      };
      const proof = await Proof.findOne(proofFilter).session(session);
      if (!proof) {
        const error = new Error(isAdmin ? "Proof not found" : "Pending proof not found");
        error.statusCode = 404;
        throw error;
      }
      if (status === "approved" && proof.status === "approved") {
        const error = new Error("Proof has already been approved");
        error.statusCode = 409;
        throw error;
      }
      const production = await Production.findOne({ order: proof.order }).session(session);
      const order = await Order.findById(proof.order).session(session);
      if (!production || !order) {
        const error = new Error("Proof production or order record is missing");
        error.statusCode = 409;
        throw error;
      }

      proof.status = status;
      proof.customerComment = typeof customerComment === "string" ? customerComment.trim().slice(0, 2000) : "";
      proof.reviewedAt = new Date();
      proof.reviewedBy = req.user._id;
      proof.approvalLog.push({ action: status, performedBy: req.user._id, comment: proof.customerComment });

      const productionState = {
        approved: { status: "approved", stage: "production" },
        "changes-requested": { status: "artwork", stage: "artwork" },
        rejected: { status: "on-hold", stage: "proof" },
        pending: { status: "proof", stage: "proof" },
      }[status];
      production.status = productionState.status;
      production.stageHistory.push({ stage: productionState.status, changedBy: req.user._id, remarks: proof.customerComment || `Proof ${status}` });
      order.productionStage = productionState.stage;

      await production.save({ session });
      await order.save({ session });
      await proof.save({ session });
      updatedProof = proof;
    });

    res.status(200).json({
      success: true,
      message: "Proof status updated successfully",
      data: updatedProof,
    });
  } catch (error) {
    next(error);
  } finally {
    if (session) await session.endSession();
  }
};

// Delete Proof (Admin)
export const deleteProof = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Valid proof ID is required" });
    const proof = await Proof.findByIdAndDelete(req.params.id);

    if (!proof) {
      return res.status(404).json({
        success: false,
        message: "Proof not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Proof deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};
