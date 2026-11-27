
import Design from "../models/Design.js";

// Create Design
export const createDesign = async (req, res, next) => {
  try {
    const design = await Design.create({
      ...req.body,
      customer: req.user._id,
    });

    res.status(201).json({
      success: true,
      message: "Design created successfully",
      data: design,
    });
  } catch (error) {
    next(error);
  }
};

// Get All Designs
export const getDesigns = async (req, res, next) => {
  try {
    const designs = await Design.find({
      customer: req.user._id,
    }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: designs,
    });
  } catch (error) {
    next(error);
  }
};

// Get Single Design
export const getDesign = async (req, res, next) => {
  try {
    const design = await Design.findOne({
      _id: req.params.id,
      customer: req.user._id,
    });

    if (!design) {
      return res.status(404).json({
        success: false,
        message: "Design not found",
      });
    }

    res.status(200).json({
      success: true,
      data: design,
    });
  } catch (error) {
    next(error);
  }
};

// Update Design
export const updateDesign = async (req, res, next) => {
  try {
    const { name, canvas, printArea, elements, uploadedFiles, isSaved } =
      req.body;

    const design = await Design.findOneAndUpdate(
      { _id: req.params.id, customer: req.user._id },
      { name, canvas, printArea, elements, uploadedFiles, isSaved },
      { new: true, runValidators: true }
    );

    if (!design) {
      return res.status(404).json({
        success: false,
        message: "Design not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Design updated successfully",
      data: design,
    });
  } catch (error) {
    next(error);
  }
};

// Delete Design
export const deleteDesign = async (req, res, next) => {
  try {
    const design = await Design.findOneAndDelete({
      _id: req.params.id,
      customer: req.user._id,
    });

    if (!design) {
      return res.status(404).json({
        success: false,
        message: "Design not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Design deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};
