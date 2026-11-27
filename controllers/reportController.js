
import Order from "../models/Order.js";

// Get Dashboard Summary
export const getDashboardSummary = async (req, res, next) => {
  try {
    const totalOrders = await Order.countDocuments();
    const completedOrders = await Order.countDocuments({
      orderStatus: "completed",
    });
    const pendingOrders = await Order.countDocuments({
      orderStatus: "pending",
    });

    const revenue = await Order.aggregate([
      { $match: { paymentStatus: "paid" } },
      { $group: { _id: null, total: { $sum: "$pricing.total" } } },
    ]);

    res.status(200).json({
      success: true,
      data: {
        totalOrders,
        completedOrders,
        pendingOrders,
        totalRevenue: revenue[0]?.total || 0,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Get All Orders Report
export const getOrdersReport = async (req, res, next) => {
  try {
    const orders = await Order.find()
      .populate("customer product")
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, data: orders });
  } catch (error) {
    next(error);
  }
};
