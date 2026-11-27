
import mongoose from "mongoose";
import Proof from "../models/Proof.js";
import Order from "../models/Order.js";
import Production from "../models/Production.js";

// Create Proof (Admin)
export const createProof = async (req, res, next) => {
  try {
    const { orderId, version, fileUrl } = req.body;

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

    const proof = await Proof.create({
      order: order._id,
      customer: order.customer,
      version,
      fileUrl,
    });

    res.status(201).json({
      success: true,
      message: "Proof created successfully",
      data: proof,
    });
  } catch (error) {
    next(error);
  }
};

// Get All Proofs
export const getProofs = async (req, res, next) => {
  try {
    const filter =
      req.user.role === "admin" ? {} : { customer: req.user._id };

    const proofs = await Proof.find(filter)
      .populate("order")
      .populate("customer", "name email")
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
    const filter = { _id: req.params.id };

    if (req.user.role !== "admin") {
      filter.customer = req.user._id;
    }

    const proof = await Proof.findOne(filter)
      .populate("order")
      .populate("customer", "name email");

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
  try {
    const { status, customerComment } = req.body;

    if (!["approved", "changes-requested"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid proof review status",
      });
    }

    const proof = await Proof.findOne({
      _id: req.params.id,
      customer: req.user._id,
      status: "pending",
    });

    if (!proof) {
      return res.status(404).json({
        success: false,
        message: "Pending proof not found",
      });
    }

    proof.status = status;
    proof.customerComment = customerComment || "";
    proof.reviewedAt = new Date();
    proof.reviewedBy = req.user._id;

    proof.approvalLog.push({
      action: status,
      performedBy: req.user._id,
      comment: customerComment || "",
    });

    const productionStatus =
      status === "approved" ? "approved" : "artwork";

    const production = await Production.findOne({
      order: proof.order,
    });

    if (production) {
      production.status = productionStatus;

      production.stageHistory.push({
        stage: productionStatus,
        changedBy: req.user._id,
        remarks: customerComment || `Proof ${status}`,
      });

      await production.save();

      await Order.findByIdAndUpdate(proof.order, {
        productionStage:
          status === "approved" ? "proof" : "artwork",
      });
    }

    await proof.save();

    res.status(200).json({
      success: true,
      message: "Proof review submitted successfully",
      data: proof,
    });
  } catch (error) {
    next(error);
  }
};

// Delete Proof (Admin)
export const deleteProof = async (req, res, next) => {
  try {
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
