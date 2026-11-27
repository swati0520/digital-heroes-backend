import mongoose from "mongoose";

const productionSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      unique: true,
      index: true,
    },

    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    status: {
      type: String,
      enum: [
        "pending",
        "artwork",
        "proof",
        "approved",
        "in-production",
        "completed",
        "on-hold",
      ],
      default: "pending",
      index: true,
    },

    productionFiles: [
      {
        fileName: {
          type: String,
          required: true,
        },
        fileUrl: {
          type: String,
          required: true,
        },
        storageKey: {
          type: String,
        },
        fileType: {
          type: String,
          enum: ["PDF", "PNG", "JPEG", "CSV", "SVG"],
          required: true,
        },
        contentType: {
          type: String,
        },
        size: {
          type: Number,
          min: 1,
        },
        generatedAt: {
          type: Date,
          default: Date.now,
        },
        uploadedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
      },
    ],

    startedAt: {
      type: Date,
      default: null,
    },

    completedAt: {
      type: Date,
      default: null,
    },

    notes: {
      type: String,
      default: "",
    },

    stageHistory: [
      {
        stage: {
          type: String,
          required: true,
        },
        changedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
        changedAt: {
          type: Date,
          default: Date.now,
        },
        remarks: {
          type: String,
          default: "",
        },
      },
    ],
  },
  { timestamps: true }
);

const Production = mongoose.model("Production", productionSchema);

export default Production;
