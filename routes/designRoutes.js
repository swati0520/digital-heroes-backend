
import express from "express";
import {
  createDesign,
  getDesigns,
  getDesign,
  updateDesign,
  deleteDesign,
} from "../controllers/designController.js";
import { authenticate } from "../middleware/authenticate.js";

const router = express.Router();

router.use(authenticate);

router.post("/create", createDesign);
router.get("/get", getDesigns);
router.get("/getDesingById/:id", getDesign);
router.put("/updateDesign/:id", updateDesign);
router.delete("/deleteDesgin/:id", deleteDesign);

export default router;
