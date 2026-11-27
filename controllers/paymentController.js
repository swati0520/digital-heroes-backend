import Order from "../models/Order.js";
import Payment from "../models/Payment.js";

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

    const payment = await Payment.create({
      order: order._id,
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

    payment.status = status;
    payment.paidAt = status === "success" ? new Date() : null;

    await payment.save();

    await Order.findByIdAndUpdate(payment.order, {
      paymentStatus: status === "success" ? "paid" : "failed",
    });

    return res.status(200).json({
      success: true,
      message: `Mock payment ${status}`,
      data: payment,
    });
  } catch (error) {
    next(error);
  }
};

// Update Payment Status (Admin Only)
export const updatePayment = async (req, res, next) => {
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

    const payment = await Payment.findById(req.params.id);

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment not found",
      });
    }

    payment.status = status;
    payment.paidAt = status === "success" ? new Date() : null;

    await payment.save();

    const orderPaymentStatus = {
      pending: "pending",
      processing: "pending",
      success: "paid",
      failed: "failed",
      refunded: "refunded",
    };

    await Order.findByIdAndUpdate(payment.order, {
      paymentStatus: orderPaymentStatus[status],
    });

    return res.status(200).json({
      success: true,
      message: "Payment and Order status updated successfully",
      data: payment,
    });
  } catch (error) {
    next(error);
  }
};

