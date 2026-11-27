
import express from "express";
import {
  createNotification,
  getNotifications,
  markAsRead,
  deleteNotification,
} from "../controllers/notificationController.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

const router = express.Router();

router.use(authenticate);

router.post("/create", authorize("admin"), createNotification);
router.get("/get", getNotifications);
router.put("/markAsRead/:id", markAsRead);
router.delete("/deleteNotification/:id", deleteNotification);

export default router;
