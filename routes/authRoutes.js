
import express from "express";
import {
  register,
  login,
  logout,
  getProfile,
} from "../controllers/authController.js";

import { authenticate } from "../middleware/authenticate.js";

const router = express.Router();

// Public Routes
router.post("/register", register);
router.post("/login", login);

// Protected Routes
router.post("/logout", authenticate, logout);
router.get("/profile", authenticate, getProfile);

export default router;
