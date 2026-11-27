import Product from "../models/Product.js";

// Calculate Product Price
export const calculatePrice = async (req, res, next) => {
  try {
    const { productId, quantity } = req.body;

    const qty = Number(quantity);

    if (!productId || !Number.isInteger(qty) || qty < 1) {
      return res.status(400).json({
        success: false,
        message: "Valid product ID and quantity are required",
      });
    }

    const product = await Product.findById(productId);

    if (!product || !product.isActive) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const { minQuantity, maxQuantity } = product.configuration;

    if (
      qty < minQuantity ||
      (maxQuantity !== null && qty > maxQuantity)
    ) {
      return res.status(400).json({
        success: false,
        message: "Quantity is outside the allowed range",
      });
    }

    const { basePrice, pricePerUnit, taxRate, volumeDiscounts } =
      product.pricing;

    const subtotalBeforeDiscount = basePrice + pricePerUnit * qty;

    const discount = volumeDiscounts
      .filter((item) => qty >= item.minQuantity)
      .sort((a, b) => b.minQuantity - a.minQuantity)[0];

    const discountAmount = discount
      ? (subtotalBeforeDiscount * discount.discountPercentage) / 100
      : 0;

    const subtotal = subtotalBeforeDiscount - discountAmount;
    const taxAmount = (subtotal * taxRate) / 100;
    const totalAmount = subtotal + taxAmount;

    res.status(200).json({
      success: true,
      data: {
        quantity: qty,
        subtotal: Number(subtotal.toFixed(2)),
        discountAmount: Number(discountAmount.toFixed(2)),
        taxAmount: Number(taxAmount.toFixed(2)),
        totalAmount: Number(totalAmount.toFixed(2)),
      },
    });
  } catch (error) {
    next(error);
  }
};