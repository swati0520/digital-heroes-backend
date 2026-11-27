import express from "express";
import {
  createProduct,
  getProducts,
  getProduct,
  updateProduct,
  deleteProduct,
} from "../controllers/productController.js";

import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

const router = express.Router();

router.get("/get", getProducts);
router.get("/getProductById/:id", getProduct);

router.post("/create", authenticate, authorize("admin"), createProduct);
router.put("/updateProduct/:id", authenticate, authorize("admin"), updateProduct);
router.delete("/deleteProduct/:id", authenticate, authorize("admin"), deleteProduct);

export default router;