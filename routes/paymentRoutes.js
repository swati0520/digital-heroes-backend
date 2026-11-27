import express from "express";
import {
  createPayment,
  getPayments,
  getPayment,
  updatePayment,
  simulateMockPayment,
} from "../controllers/paymentController.js";

import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

const router = express.Router();

router.use(authenticate);

router.post("/create", createPayment);
router.get("/get", getPayments);
router.get("/getPaymentById/:id", getPayment);
router.post("/mock/:id",simulateMockPayment);
router.put("/updatePayment/:id", authorize("admin"), updatePayment);
router.put(
  "/updatePayment/:id",
  authorize("admin"),
  updatePayment
);

export default router;