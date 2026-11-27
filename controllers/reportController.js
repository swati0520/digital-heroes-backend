
import Order from "../models/Order.js";
import Payment from "../models/Payment.js";
import Production from "../models/Production.js";

const getDateFilter = (query) => {
  const filter = {};
  const createdAt = {};
  if (query.startDate !== undefined) {
    const start = new Date(query.startDate);
    if (Number.isNaN(start.getTime())) return { error: "startDate must be a valid date" };
    createdAt.$gte = start;
  }
  if (query.endDate !== undefined) {
    const end = new Date(query.endDate);
    if (Number.isNaN(end.getTime())) return { error: "endDate must be a valid date" };
    if (/^\d{4}-\d{2}-\d{2}$/.test(query.endDate)) end.setUTCHours(23, 59, 59, 999);
    createdAt.$lte = end;
  }
  if (createdAt.$gte && createdAt.$lte && createdAt.$gte > createdAt.$lte) return { error: "startDate must be before or equal to endDate" };
  if (Object.keys(createdAt).length) filter.createdAt = createdAt;
  return { filter };
};

// Get Dashboard Summary
export const getDashboardSummary = async (req, res, next) => {
  try {
    const dateResult = getDateFilter(req.query);
    if (dateResult.error) return res.status(400).json({ success: false, message: dateResult.error });
    const filter = dateResult.filter;
    const [totalOrders, completedOrders, pendingOrders, revenue] = await Promise.all([
      Order.countDocuments(filter),
      Order.countDocuments({ ...filter, orderStatus: "completed" }),
      Order.countDocuments({ ...filter, orderStatus: "pending" }),
      Payment.aggregate([
        { $match: { ...filter, status: "success", verifiedAt: { $ne: null } } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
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
    const dateResult = getDateFilter(req.query);
    if (dateResult.error) return res.status(400).json({ success: false, message: dateResult.error });
    const orders = await Order.find(dateResult.filter)
      .populate("customer product")
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, data: orders });
  } catch (error) {
    next(error);
  }
};

export const getPaymentsReport = async (req, res, next) => {
  try {
    const dateResult = getDateFilter(req.query);
    if (dateResult.error) return res.status(400).json({ success: false, message: dateResult.error });
    const [summary, payments] = await Promise.all([
      Payment.aggregate([
        { $match: dateResult.filter },
        { $group: {
          _id: null,
          totalPayments: { $sum: 1 },
          successfulPayments: { $sum: { $cond: [{ $eq: ["$status", "success"] }, 1, 0] } },
          pendingPayments: { $sum: { $cond: [{ $in: ["$status", ["pending", "processing"]] }, 1, 0] } },
          failedPayments: { $sum: { $cond: [{ $eq: ["$status", "failed"] }, 1, 0] } },
          refundedPayments: { $sum: { $cond: [{ $eq: ["$status", "refunded"] }, 1, 0] } },
          totalRevenue: { $sum: { $cond: [{ $and: [{ $eq: ["$status", "success"] }, { $ne: ["$verifiedAt", null] }] }, "$amount", 0] } },
        } },
      ]),
      Payment.find(dateResult.filter).populate("customer", "name email").populate("order", "orderNumber").sort({ createdAt: -1 }),
    ]);
    res.status(200).json({ success: true, data: { summary: summary[0] || { totalPayments: 0, successfulPayments: 0, pendingPayments: 0, failedPayments: 0, refundedPayments: 0, totalRevenue: 0 }, payments } });
  } catch (error) { next(error); }
};

export const getProductionReport = async (req, res, next) => {
  try {
    const dateResult = getDateFilter(req.query);
    if (dateResult.error) return res.status(400).json({ success: false, message: dateResult.error });
    const statuses = await Production.aggregate([
      { $match: dateResult.filter },
      { $group: { _id: "$status", count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);
    const total = statuses.reduce((sum, item) => sum + item.count, 0);
    res.status(200).json({ success: true, data: { total, statuses } });
  } catch (error) { next(error); }
};
