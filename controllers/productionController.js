
import mongoose from "mongoose";
import Production from "../models/Production.js";
import Order from "../models/Order.js";

// Create Production
export const createProduction = async (req, res, next) => {
  try {
    const { orderId } = req.body;

    if (!mongoose.isValidObjectId(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Valid order ID is required",
      });
    }

    const order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    const production = await Production.create({
      order: orderId,
      notes: req.body.notes || "",
      stageHistory: [
        {
          stage: "pending",
          changedBy: req.user._id,
          remarks: "Production created",
        },
      ],
    });

    res.status(201).json({
      success: true,
      message: "Production created successfully",
      data: production,
    });
  } catch (error) {
    next(error);
  }
};

// Get All Productions
export const getProductions = async (req, res, next) => {
  try {
    const productions = await Production.find()
      .populate({
        path: "order",
        populate: [
          {
            path: "customer",
            select: "name email",
          },
          {
            path: "product",
            select: "name image description category",
          },
        ],
      })
      .populate("assignedTo")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      total: productions.length,
      data: productions,
    });
  } catch (error) {
    next(error);
  }
};

// Get Single Production
export const getProduction = async (req, res, next) => {
  try {
    const production = await Production.findById(req.params.id)
      .populate({
        path: "order",
        populate: [
          {
            path: "customer",
            select: "name email",
          },
          {
            path: "product",
            select: "name image description category",
          },
        ],
      })
      .populate("assignedTo");

    if (!production) {
      return res.status(404).json({
        success: false,
        message: "Production not found",
      });
    }

    res.status(200).json({
      success: true,
      data: production,
    });
  } catch (error) {
    next(error);
  }
};

// Update Production
export const updateProduction = async (req, res, next) => {
  try {
    const {
      assignedTo,
      status,
      productionFiles,
      notes,
    } = req.body;

    const production = await Production.findById(req.params.id);

    if (!production) {
      return res.status(404).json({
        success: false,
        message: "Production not found",
      });
    }

    if (assignedTo !== undefined) production.assignedTo = assignedTo;
    if (productionFiles !== undefined) {
      production.productionFiles = productionFiles;
    }
    if (notes !== undefined) production.notes = notes;

    if (status !== undefined && status !== production.status) {
      const stageMap = {
        pending: "quote",
        artwork: "artwork",
        proof: "proof",
        approved: "proof",
        "in-production": "production",
        completed: "completed",
      };

      production.status = status;

      production.stageHistory.push({
        stage: status,
        changedBy: req.user._id,
        remarks: notes || `Status changed to ${status}`,
      });

      if (status === "on-hold") {
    
      } else {
        await Order.findByIdAndUpdate(production.order, {
          productionStage: stageMap[status],
        });
      }

      if (status === "pending" || status === "artwork") {
        production.startedAt = production.startedAt || new Date();
      }

      if (status === "completed") {
        production.completedAt = new Date();

        await Order.findByIdAndUpdate(production.order, {
          orderStatus: "completed",
          completedAt: new Date(),
        });
      }
    }

    await production.save();

    res.status(200).json({
      success: true,
      message: "Production updated successfully",
      data: production,
    });
  } catch (error) {
    next(error);
  }
};
