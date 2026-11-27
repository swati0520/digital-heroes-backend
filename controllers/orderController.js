
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import Design from "../models/Design.js";
import mongoose from "mongoose";

const orderStatuses = ["pending", "confirmed", "processing", "completed", "cancelled"];
const productionStages = ["quote", "order", "artwork", "proof", "production", "completed"];
const statusTransitions = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};
const stageTransitions = {
  quote: ["order"],
  order: ["artwork"],
  artwork: ["proof"],
  proof: ["production"],
  production: ["completed"],
  completed: [],
};

const isAllowedOption = (value, options) => !options?.length || options.includes(value);

const getOrderPricing = (product, quantity) => {
  const { minQuantity, maxQuantity } = product.configuration;
  if (quantity < minQuantity || (maxQuantity !== null && quantity > maxQuantity)) {
    return { error: "Quantity is outside the allowed range" };
  }

  const { basePrice, pricePerUnit, taxRate, volumeDiscounts } = product.pricing;
  const beforeDiscount = basePrice + pricePerUnit * quantity;
  const tier = volumeDiscounts
    .filter((item) => quantity >= item.minQuantity)
    .sort((a, b) => b.minQuantity - a.minQuantity)[0];
  const discount = tier ? (beforeDiscount * tier.discountPercentage) / 100 : 0;
  const subtotal = beforeDiscount - discount;
  const tax = (subtotal * taxRate) / 100;
  return {
    unitPrice: Number((beforeDiscount / quantity).toFixed(2)),
    subtotal: Number(subtotal.toFixed(2)),
    discount: Number(discount.toFixed(2)),
    tax: Number(tax.toFixed(2)),
    total: Number((subtotal + tax).toFixed(2)),
    currency: "INR",
  };
};

// Create Order
export const createOrder = async (req, res, next) => {
  try {
    const { product: productId, design: designId, configuration = {} } = req.body;
    const quantity = Number(configuration.quantity);
    if (!mongoose.isValidObjectId(productId) || !Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({ success: false, message: "Valid product and configuration quantity are required" });
    }

    const product = await Product.findOne({ _id: productId, isActive: true });
    if (!product) return res.status(400).json({ success: false, message: "Product is invalid or inactive" });

    if (!isAllowedOption(configuration.material, product.configuration.materials)) {
      return res.status(400).json({ success: false, message: "Material is not available for this product" });
    }
    if (!isAllowedOption(configuration.orientation, product.configuration.orientations)) {
      return res.status(400).json({ success: false, message: "Orientation is not available for this product" });
    }
    const availableSizes = product.configuration.sizes || [];
    if (availableSizes.length && !configuration.size) {
      return res.status(400).json({ success: false, message: "A size is required for this product" });
    }
    if (configuration.size && (!Number.isFinite(Number(configuration.size.width)) || Number(configuration.size.width) <= 0 || !Number.isFinite(Number(configuration.size.height)) || Number(configuration.size.height) <= 0)) {
      return res.status(400).json({ success: false, message: "Size width and height must be positive numbers" });
    }
    if (configuration.size && availableSizes.length) {
      const requested = configuration.size;
      const hasDimensionDefinitions = availableSizes.some((size) => size && typeof size === "object" && size.width !== undefined && size.height !== undefined);
      const sizeIsAvailable = availableSizes.some((size) => {
        if (size && typeof size === "object" && size.width !== undefined && size.height !== undefined) {
          return Number(size.width) === Number(requested.width) && Number(size.height) === Number(requested.height) &&
            (size.unit === undefined || requested.unit === undefined || size.unit === requested.unit);
        }
        const requestedLabel = requested.label ?? requested.name;
        const availableLabel = size && typeof size === "object" ? size.label ?? size.name : size;
        return requestedLabel !== undefined && availableLabel !== undefined && String(availableLabel) === String(requestedLabel);
      });
      if (!sizeIsAvailable) {
        const message = hasDimensionDefinitions ? "Size is not available for this product" : "Selected size must match an available product size";
        return res.status(400).json({ success: false, message });
      }
    }

    if (designId !== undefined && designId !== null && designId !== "") {
      if (!mongoose.isValidObjectId(designId)) return res.status(400).json({ success: false, message: "Valid design ID is required" });
      const design = await Design.findOne({ _id: designId, customer: req.user._id });
      if (!design) return res.status(400).json({ success: false, message: "Design is invalid or does not belong to this customer" });
      if (String(design.product) !== String(product._id)) return res.status(400).json({ success: false, message: "Design does not belong to the selected product" });
    }

    const pricing = getOrderPricing(product, quantity);
    if (pricing.error) return res.status(400).json({ success: false, message: pricing.error });
    const order = await Order.create({
      orderNumber: req.body.orderNumber,
      customer: req.user._id,
      product: product._id,
      design: designId || null,
      configuration: { ...configuration, quantity },
      pricing,
      notes: req.body.notes || "",
    });

    res.status(201).json({
      success: true,
      message: "Order created successfully",
      data: order,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminOrders = async (req, res, next) => {
  try {
    const orders = await Order.find().populate("customer", "name email").populate("product design").sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: orders });
  } catch (error) { next(error); }
};

export const getAdminOrder = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id).populate("customer", "name email").populate("product design");
    if (!order) return res.status(404).json({ success: false, message: "Order not found" });
    res.status(200).json({ success: true, data: order });
  } catch (error) { next(error); }
};

export const updateAdminOrder = async (req, res, next) => {
  try {
    const { orderStatus, productionStage, adminNotes } = req.body;
    if (orderStatus === undefined && productionStage === undefined && adminNotes === undefined) {
      return res.status(400).json({ success: false, message: "Provide orderStatus, productionStage, or adminNotes" });
    }
    if (orderStatus !== undefined && !orderStatuses.includes(orderStatus)) return res.status(400).json({ success: false, message: "Invalid order status" });
    if (productionStage !== undefined && !productionStages.includes(productionStage)) return res.status(400).json({ success: false, message: "Invalid production stage" });

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: "Order not found" });
    if (orderStatus !== undefined && orderStatus !== order.orderStatus && !statusTransitions[order.orderStatus]?.includes(orderStatus)) {
      return res.status(400).json({ success: false, message: `Order cannot transition from ${order.orderStatus} to ${orderStatus}` });
    }
    if (productionStage !== undefined && productionStage !== order.productionStage && !stageTransitions[order.productionStage]?.includes(productionStage)) {
      return res.status(400).json({ success: false, message: `Production stage cannot transition from ${order.productionStage} to ${productionStage}` });
    }
    if (orderStatus !== undefined) {
      order.orderStatus = orderStatus;
      if (orderStatus === "completed") order.completedAt = new Date();
    }
    if (productionStage !== undefined) order.productionStage = productionStage;
    if (adminNotes !== undefined) order.adminNotes = adminNotes;
    await order.save();
    res.status(200).json({ success: true, message: "Order updated successfully", data: order });
  } catch (error) { next(error); }
};

// Get All Orders
export const getOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({
      customer: req.user._id,
    })
      .populate("customer", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: orders,
    });
  } catch (error) {
    next(error);
  }
};

// Get Single Order
export const getOrder = async (req, res, next) => {
  try {
    const order = await Order.findOne({
      _id: req.params.id,
      customer: req.user._id,
    }).populate("customer", "name email");

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    res.status(200).json({
      success: true,
      data: order,
    });
  } catch (error) {
    next(error);
  }
};

// Update Order
export const updateOrder = async (req, res, next) => {
  try {
    const { notes } = req.body;

    const order = await Order.findOneAndUpdate(
      {
        _id: req.params.id,
        customer: req.user._id,
      },
      { notes },
      { new: true, runValidators: true }
    );

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Order updated successfully",
      data: order,
    });
  } catch (error) {
    next(error);
  }
};

// Delete Order
export const deleteOrder = async (req, res, next) => {
  try {
    const order = await Order.findOneAndDelete({
      _id: req.params.id,
      customer: req.user._id,
      orderStatus: "pending",
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Pending order not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Order deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};
