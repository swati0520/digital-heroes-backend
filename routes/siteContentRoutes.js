import express from "express";
import {
  getSiteContent,
  updateSiteContent,
  publishSiteContent,
  unpublishSiteContent,
} from "../controllers/siteContentController.js";

import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

const router = express.Router();

// Public Route
router.get("/get", getSiteContent);

// Admin Routes
router.put("/update", authenticate, authorize("admin"), updateSiteContent);
router.put("/publish", authenticate, authorize("admin"), publishSiteContent);
router.put("/unpublish", authenticate, authorize("admin"), unpublishSiteContent);

export default router;
