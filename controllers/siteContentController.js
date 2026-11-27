
import SiteContent from "../models/SiteContent.js";

// Get Published Site Content
export const getSiteContent = async (req, res, next) => {
  try {
    const content = await SiteContent.findOne({
      key: "main",
      isPublished: true,
    });

    res.status(200).json({
      success: true,
      data: content,
    });
  } catch (error) {
    next(error);
  }
};

// Update Site Content
export const updateSiteContent = async (req, res, next) => {
  try {
    const content = await SiteContent.findOneAndUpdate(
      { key: "main" },
      { content: req.body.content, updatedBy: req.user._id },
      { new: true, upsert: true, runValidators: true }
    );

    res.status(200).json({ success: true, data: content });
  } catch (error) {
    next(error);
  }
};

// Publish Site Content
export const publishSiteContent = async (req, res, next) => {
  try {
    const content = await SiteContent.findOneAndUpdate(
      { key: "main" },
      {
        isPublished: true,
        publishedAt: new Date(),
        updatedBy: req.user._id,
      },
      { new: true }
    );

    if (!content) {
      return res.status(404).json({
        success: false,
        message: "Site content not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Site content published successfully",
      data: content,
    });
  } catch (error) {
    next(error);
  }
};
