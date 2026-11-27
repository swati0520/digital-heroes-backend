
import express from "express";
import {
  createInvoice,
  getInvoices,
  getInvoice,
  updateInvoice,
  downloadInvoicePdf,
} from "../controllers/invoiceController.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

const router = express.Router();

router.use(authenticate);

// Admin Routes
router.post("/create", authorize("admin"), createInvoice);
router.get("/get", getInvoices);
router.put("/updateInvoice/:id", authorize("admin"), updateInvoice);

// Get Invoice By ID
router.get("/getInvoiceById/:id/pdf", downloadInvoicePdf);
router.get("/getInvoiceById/:id", getInvoice);

export default router;
