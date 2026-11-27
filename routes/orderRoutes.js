
import express from "express";
import {
  createOrder,
  getOrders,
  getOrder,
  updateOrder,
  deleteOrder,
  getAdminOrders,
  getAdminOrder,
  updateAdminOrder,
} from "../controllers/orderController.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

const router = express.Router();

router.use(authenticate);

router.post("/create", createOrder);
router.get("/get", getOrders);
router.get("/getOrderById/:id", getOrder);
router.put("/updateOrder/:id", updateOrder);
router.delete("/deleteOrder/:id", deleteOrder);
router.get("/admin", authorize("admin"), getAdminOrders);
router.get("/admin/:id", authorize("admin"), getAdminOrder);
router.put("/admin/:id", authorize("admin"), updateAdminOrder);

export default router;
