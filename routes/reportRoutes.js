import express from "express";
import {
  getDashboardSummary,
  getOrdersReport,
  getPaymentsReport,
  getProductionReport,
} from "../controllers/reportController.js";

import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

const router = express.Router();

router.use(authenticate, authorize("admin"));

router.get("/dashboard", getDashboardSummary);
router.get("/orders", getOrdersReport);
router.get("/payments", getPaymentsReport);
router.get("/production", getProductionReport);

export default router;
