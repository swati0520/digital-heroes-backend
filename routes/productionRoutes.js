import express from "express";
import {
  createProduction,
  getProductions,
  getProduction,
  updateProduction,
  validateProductionFileParent,
  uploadProductionFile,
  listProductionFiles,
  downloadProductionFile,
  deleteProductionFile,
} from "../controllers/productionController.js";

import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { receiveProductionFile } from "../middleware/upload.js";

const router = express.Router();

router.use(authenticate, authorize("admin"));

router.post("/create", createProduction);
router.get("/get", getProductions);
router.get("/getProductionById/:id", getProduction);
router.put("/updateProduction/:id", updateProduction);
router.post("/:productionId/files", validateProductionFileParent, receiveProductionFile, uploadProductionFile);
router.get("/:productionId/files", validateProductionFileParent, listProductionFiles);
router.get("/order/:orderId/files", validateProductionFileParent, listProductionFiles);
router.get("/:productionId/files/:fileId/download", validateProductionFileParent, downloadProductionFile);
router.delete("/:productionId/files/:fileId", validateProductionFileParent, deleteProductionFile);

export default router;
