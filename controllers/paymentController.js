import Order from "../models/Order.js";
import Payment from "../models/Payment.js";
import Invoice from "../models/Invoice.js";
import mongoose from "mongoose";

// Common population for payment details
const populatePayment = (query) => {
  return query
    .populate("customer", "name email phone")
    .populate({
      path: "order",
      select:
        "orderNumber customer product design configuration pricing orderStatus paymentStatus productionStage notes createdAt",
      populate: [
        {
          path: "customer",
          select: "name email phone",
        },
        {
          path: "product",
          select: "name category image",
        },
        {
          path: "design",
        },
      ],
    });
};

// Create Payment
export const createPayment = async (req, res, next) => {
  try {
    const { orderId, paymentGateway } = req.body;
    if (!mongoose.isValidObjectId(orderId)) return res.status(400).json({ success: false, message: "Valid order ID is required" });
    if (paymentGateway !== "mock") {
      return res.status(501).json({ success: false, message: "A live payment gateway is not configured" });
    }
    if (process.env.NODE_ENV === "production") {
      return res.status(403).json({ success: false, message: "Mock payments are disabled in production" });
    }

    const order = await Order.findOne({
      _id: orderId,
      customer: req.user._id,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    if (order.paymentStatus === "paid") {
      return res.status(400).json({
        success: false,
        message: "Order is already paid",
      });
    }

    const activePayment = await Payment.findOne({ order: order._id, status: { $in: ["pending", "processing"] } });
    if (activePayment) return res.status(409).json({ success: false, message: "A payment attempt is already in progress for this order" });

    const payment = await Payment.create({
      order: order._id,
      activeOrder: order._id,
      customer: req.user._id,
      paymentGateway,
      amount: order.pricing.total,
      currency: order.pricing.currency || "INR",
    });

    return res.status(201).json({
      success: true,
      message: "Payment created successfully",
      data: payment,
    });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: "A payment attempt is already active for this order" });
    next(error);
  }
};

// Get All Payments
export const getPayments = async (req, res, next) => {
  try {
    const filter =
      req.user.role === "admin"
        ? {}
        : { customer: req.user._id };

    const payments = await populatePayment(
      Payment.find(filter)
    ).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      data: payments,
    });
  } catch (error) {
    next(error);
  }
};

// Get Single Payment
export const getPayment = async (req, res, next) => {
  try {
    const filter = {
      _id: req.params.id,
      ...(req.user.role === "admin"
        ? {}
        : { customer: req.user._id }),
    };

    const payment = await populatePayment(
      Payment.findOne(filter)
    );

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: payment,
    });
  } catch (error) {
    next(error);
  }
};

// Simulate Mock Payment
export const simulateMockPayment = async (req, res, next) => {
  let session;
  try {
    if (process.env.NODE_ENV === "production") {
      return res.status(403).json({
        success: false,
        message: "Mock payments are disabled in production",
      });
    }

    const { status } = req.body;

    if (!["success", "failed"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be success or failed",
      });
    }

    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Valid payment ID is required" });
    const payment = await Payment.findOne({
      _id: req.params.id,
      customer: req.user._id,
      paymentGateway: "mock",
      status: "pending",
    });

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Pending mock payment not found",
      });
    }
    session = await mongoose.startSession();
    let updatedPayment;
    await session.withTransaction(async () => {
      const currentPayment = await Payment.findOne({ _id: payment._id, status: "pending", paymentGateway: "mock", customer: req.user._id }).session(session);
      if (!currentPayment) {
        const error = new Error("Pending mock payment not found");
        error.statusCode = 404;
        throw error;
      }
      const order = await Order.findOne({ _id: currentPayment.order, customer: currentPayment.customer }).session(session);
      if (!order) {
        const error = new Error("Payment order association is invalid");
        error.statusCode = 409;
        throw error;
      }
      if (order.paymentStatus === "paid") {
        const error = new Error("Order is already paid");
        error.statusCode = 409;
        throw error;
      }
      currentPayment.status = status;
      currentPayment.paidAt = status === "success" ? new Date() : null;
      currentPayment.activeOrder = status === "failed" ? undefined : order._id;
      order.paymentStatus = status === "success" ? "paid" : "failed";
      await currentPayment.save({ session });
      await order.save({ session });
      await Invoice.updateMany({ order: order._id }, { $set: { paymentStatus: order.paymentStatus } }, { session });
      updatedPayment = currentPayment;
    });

    return res.status(200).json({
      success: true,
      message: `Mock payment ${status}`,
      data: updatedPayment,
    });
  } catch (error) {
    next(error);
  } finally {
    if (session) await session.endSession();
  }
};

// Update Payment Status (Admin Only)
export const updatePayment = async (req, res, next) => {
  let session;
  try {
    const { status } = req.body;

    const allowedStatuses = [
      "pending",
      "processing",
      "success",
      "failed",
      "refunded",
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment status",
      });
    }

    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Valid payment ID is required" });
    const payment = await Payment.findById(req.params.id);

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment not found",
      });
    }

    if (payment.paymentGateway !== "mock") return res.status(409).json({ success: false, message: "Payment status must be confirmed by an integrated gateway" });

    const orderPaymentStatus = {
      pending: "pending",
      processing: "pending",
      success: "paid",
      failed: "failed",
      refunded: "refunded",
    };

    session = await mongoose.startSession();
    let updatedPayment;
    await session.withTransaction(async () => {
      const currentPayment = await Payment.findById(payment._id).session(session);
      if (!currentPayment || currentPayment.paymentGateway !== "mock") {
        const error = new Error("Payment not found or not eligible for manual status update");
        error.statusCode = 404;
        throw error;
      }
      const order = await Order.findById(currentPayment.order).session(session);
      if (!order || String(order.customer) !== String(currentPayment.customer)) {
        const error = new Error("Payment order association is invalid");
        error.statusCode = 409;
        throw error;
      }
      currentPayment.status = status;
      currentPayment.paidAt = status === "success" ? new Date() : null;
      currentPayment.activeOrder = status === "failed" ? undefined : order._id;
      order.paymentStatus = orderPaymentStatus[status];
      await currentPayment.save({ session });
      await order.save({ session });
      await Invoice.updateMany({ order: order._id }, { $set: { paymentStatus: order.paymentStatus } }, { session });
      updatedPayment = currentPayment;
    });

    return res.status(200).json({
      success: true,
      message: "Payment and Order status updated successfully",
      data: updatedPayment,
    });
  } catch (error) {
    next(error);
  } finally {
    if (session) await session.endSession();
  }
};

