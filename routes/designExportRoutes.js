import express from "express";
import {
  exportDesignAsPDF,
  exportDesignAsPNG,
} from "../controllers/designExportController.js";

import { authenticate } from "../middleware/authenticate.js";

const router = express.Router();

router.post("/:designId/export/pdf", authenticate, exportDesignAsPDF);
router.post("/:designId/export/png", authenticate, exportDesignAsPNG);

export default router;