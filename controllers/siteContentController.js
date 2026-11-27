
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
    const submitted = req.body.content;
    if (!submitted || typeof submitted !== "object" || Array.isArray(submitted) || Object.getPrototypeOf(submitted) !== Object.prototype) {
      return res.status(400).json({ success: false, message: "Content must be a JSON object" });
    }
    const content = await SiteContent.findOneAndUpdate(
      { key: "main" },
      { content: submitted, isPublished: false, publishedAt: null, updatedBy: req.user._id },
      { new: true, upsert: true, runValidators: true }
    );

    res.status(200).json({ success: true, data: content });
  } catch (error) {
    next(error);
  }
};

export const unpublishSiteContent = async (req, res, next) => {
  try {
    const content = await SiteContent.findOneAndUpdate(
      { key: "main" },
      { isPublished: false, publishedAt: null, updatedBy: req.user._id },
      { new: true }
    );
    if (!content) return res.status(404).json({ success: false, message: "Site content not found" });
    res.status(200).json({ success: true, message: "Site content unpublished successfully", data: content });
  } catch (error) { next(error); }
};

// Publish Site Content
export const publishSiteContent = async (req, res, next) => {
  try {
    const content = await SiteContent.findOne({ key: "main" });

    if (!content) {
      return res.status(404).json({
        success: false,
        message: "Site content not found",
      });
    }

    if (!content.content || typeof content.content !== "object" || Array.isArray(content.content) || !Object.keys(content.content).length) {
      return res.status(400).json({ success: false, message: "Site content must be a non-empty JSON object before publishing" });
    }
    content.isPublished = true;
    content.publishedAt = new Date();
    content.updatedBy = req.user._id;
    await content.save();

    res.status(200).json({
      success: true,
      message: "Site content published successfully",
      data: content,
    });
  } catch (error) {
    next(error);
  }
};
