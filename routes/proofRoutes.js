import express from "express";
import {
  createProof,
  getProofs,
  getProof,
  updateProof,
  deleteProof,
  downloadProofFile,
} from "../controllers/proofController.js";

import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

const router = express.Router();

router.use(authenticate);

router.post("/create", authorize("admin"), createProof);
router.get("/get", getProofs);
router.get("/getProofById/:id", getProof);
router.get("/:id/file", downloadProofFile);
router.put("/updateProof/:id", updateProof);
router.delete("/deleteProof/:id", authorize("admin"), deleteProof);

export default router;
