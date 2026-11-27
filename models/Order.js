
import mongoose from "mongoose";

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },

    design: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Design",
      default: null,
    },

    configuration: {
      size: {
        width: Number,
        height: Number,
        unit: {
          type: String,
          enum: ["mm", "cm", "inch"],
          default: "mm",
        },
      },

      material: String,

      orientation: {
        type: String,
        enum: ["portrait", "landscape"],
      },

      quantity: {
        type: Number,
        required: true,
        min: 1,
      },

      additionalOptions: {
        type: mongoose.Schema.Types.Mixed,
        default: {},
      },
    },

    pricing: {
      unitPrice: {
        type: Number,
        required: true,
        min: 0,
      },

      subtotal: {
        type: Number,
        required: true,
        min: 0,
      },

      discount: {
        type: Number,
        default: 0,
        min: 0,
      },

      tax: {
        type: Number,
        default: 0,
        min: 0,
      },

      total: {
        type: Number,
        required: true,
        min: 0,
      },

      currency: {
        type: String,
        default: "INR",
      },
    },

    productionStage: {
      type: String,
      enum: [
        "quote",
        "order",
        "artwork",
        "proof",
        "production",
        "completed",
      ],
      default: "quote",
      index: true,
    },

    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "refunded"],
      default: "pending",
    },

    orderStatus: {
      type: String,
      enum: [
        "pending",
        "confirmed",
        "processing",
        "completed",
        "cancelled",
      ],
      default: "pending",
    },

    notes: {
      type: String,
      default: "",
      trim: true,
    },

    adminNotes: {
      type: String,
      default: "",
      trim: true,
    },

    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const Order = mongoose.model("Order", orderSchema);

export default Order;
