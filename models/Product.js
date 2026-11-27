import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    division: {
      type: String,
      required: true,
      enum: [
        "labels-stickers",
        "race-event-numbers",
        "mtb-boards",
        "stamps",
        "trophies",
        "laser-cut-work",
      ],
      index: true,
    },

    description: {
      type: String,
      default: "",
    },

    images: {
      type: [String],
      default: [],
    },

    configuration: {
      sizes: {
        type: [mongoose.Schema.Types.Mixed],
        default: [],
      },

      materials: {
        type: [String],
        default: [],
      },

      orientations: {
        type: [String],
        default: ["portrait", "landscape"],
      },

      minQuantity: {
        type: Number,
        default: 1,
        min: 1,
      },

      maxQuantity: {
        type: Number,
        default: null,
      },
    },

    pricing: {
      basePrice: {
        type: Number,
        required: true,
        min: 0,
      },

      pricePerUnit: {
        type: Number,
        required: true,
        min: 0,
      },

      taxRate: {
        type: Number,
        default: 0,
        min: 0,
        max: 100,
      },

      volumeDiscounts: {
        type: [
          {
            minQuantity: {
              type: Number,
              required: true,
              min: 1,
            },

            discountPercentage: {
              type: Number,
              required: true,
              min: 0,
              max: 100,
            },
          },
        ],
        default: [],
      },
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

const Product = mongoose.model("Product", productSchema);

export default Product;