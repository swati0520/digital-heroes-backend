
import mongoose from "mongoose";

const designSchema = new mongoose.Schema(
  {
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

    name: {
      type: String,
      required: true,
      trim: true,
    },

    canvas: {
      width: {
        type: Number,
        required: true,
        min: 1,
      },
      height: {
        type: Number,
        required: true,
        min: 1,
      },
      unit: {
        type: String,
        enum: ["mm", "cm", "inch", "px"],
        default: "mm",
      },
    },

    printArea: {
      width: {
        type: Number,
        required: true,
        min: 1,
      },
      height: {
        type: Number,
        required: true,
        min: 1,
      },
    },

    elements: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },

    uploadedFiles: [
      {
        fileName: {
          type: String,
          trim: true,
        },
        fileUrl: String,
        fileType: {
          type: String,
          enum: ["PDF", "SVG", "AI", "PNG", "JPEG"],
        },
      },
    ],

    status: {
      type: String,
      enum: ["draft", "submitted", "approved", "archived"],
      default: "draft",
      index: true,
    },

    isSaved: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

const Design = mongoose.model("Design", designSchema);

export default Design;
