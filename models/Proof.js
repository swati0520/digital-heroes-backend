import mongoose from "mongoose";

const proofSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      index: true,
    },

    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    version: {
      type: Number,
      required: true,
      min: 1,
    },

    fileUrl: {
      type: String,
      required: true,
    },

    sourceFileId: {
      type: mongoose.Schema.Types.ObjectId,
    },

    status: {
      type: String,
      enum: ["pending", "approved", "changes-requested", "rejected"],
      default: "pending",
      index: true,
    },

    customerComment: {
      type: String,
      default: "",
    },

    reviewedAt: {
      type: Date,
      default: null,
    },

    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    approvalLog: [
      {
        action: {
          type: String,
          enum: ["created", "pending", "approved", "changes-requested", "rejected"],
          required: true,
        },
        performedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        comment: {
          type: String,
          default: "",
        },
        performedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
  },
  { timestamps: true }
);

proofSchema.index({ order: 1, version: 1 }, { unique: true });

const Proof = mongoose.model("Proof", proofSchema);

export default Proof;
