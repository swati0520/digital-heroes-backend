import express from "express";
import {
  createProduction,
  getProductions,
  getProduction,
  updateProduction,
} from "../controllers/productionController.js";

import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

const router = express.Router();

router.use(authenticate, authorize("admin"));

router.post("/create", createProduction);
router.get("/get", getProductions);
router.get("/getProductionById/:id", getProduction);
router.put("/updateProduction/:id", updateProduction);

export default router;