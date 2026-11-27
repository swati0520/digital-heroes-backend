
import Invoice from "../models/Invoice.js";
import Order from "../models/Order.js";
import mongoose from "mongoose";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const pdfText = (value) => String(value ?? "").normalize("NFKD").replace(/[^\x20-\x7e]/g, "?");
const safeFilename = (value) => String(value).replace(/[^a-z0-9._-]/gi, "_").slice(0, 100) || "invoice";

const wrapText = (text, font, size, maxWidth) => {
  const words = pdfText(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && font.widthOfTextAtSize(candidate, size) > maxWidth) {
      lines.push(line);
      line = word;
    } else line = candidate;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
};

// Create Invoice
export const createInvoice = async (req, res, next) => {
  try {
    const orderId = req.body.orderId || req.body.order;
    if (!mongoose.isValidObjectId(orderId)) return res.status(400).json({ success: false, message: "Valid order ID is required" });
    const order = await Order.findById(orderId);
    if (!order) return res.status(404).json({ success: false, message: "Order not found" });

    let dueDate;
    if (req.body.dueDate !== undefined && req.body.dueDate !== null && req.body.dueDate !== "") {
      dueDate = new Date(req.body.dueDate);
      if (Number.isNaN(dueDate.getTime())) return res.status(400).json({ success: false, message: "Due date is invalid" });
    }
    const invoiceNumber = req.body.invoiceNumber === undefined ? `INV-${order.orderNumber}` : req.body.invoiceNumber;
    if (typeof invoiceNumber !== "string" || !invoiceNumber.trim() || invoiceNumber.trim().length > 100) {
      return res.status(400).json({ success: false, message: "Invoice number must be a non-empty string of at most 100 characters" });
    }

    const invoice = await Invoice.create({
      invoiceNumber: invoiceNumber.trim(),
      order: order._id,
      customer: order.customer,
      subtotal: order.pricing.subtotal,
      taxAmount: order.pricing.tax,
      discountAmount: order.pricing.discount,
      totalAmount: order.pricing.total,
      currency: order.pricing.currency || "INR",
      paymentStatus: order.paymentStatus,
      dueDate,
    });

    res.status(201).json({
      success: true,
      message: "Invoice created successfully",
      data: invoice,
    });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: "An invoice already exists for this order or invoice number" });
    next(error);
  }
};

// Get All Invoices
export const getInvoices = async (req, res, next) => {
  try {
    const filter = req.user.role === "admin" ? {} : { customer: req.user._id };
    const invoices = await Invoice.find(filter)
      .populate("order customer")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: invoices,
    });
  } catch (error) {
    next(error);
  }
};

// Get Single Invoice
export const getInvoice = async (req, res, next) => {
  try {
    const filter = {
      _id: req.params.id,
      ...(req.user.role === "admin" ? {} : { customer: req.user._id }),
    };
    const invoice = await Invoice.findOne(filter).populate("order customer");

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found",
      });
    }

    res.status(200).json({
      success: true,
      data: invoice,
    });
  } catch (error) {
    next(error);
  }
};

export const downloadInvoicePdf = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Valid invoice ID is required" });
    const filter = {
      _id: req.params.id,
      ...(req.user.role === "admin" ? {} : { customer: req.user._id }),
    };
    const invoice = await Invoice.findOne(filter)
      .populate({ path: "order", populate: [{ path: "product" }, { path: "design" }] })
      .populate("customer", "name email phone address");
    if (!invoice || !invoice.order || !invoice.customer || String(invoice.order.customer?._id || invoice.order.customer) !== String(invoice.customer._id)) {
      return res.status(404).json({ success: false, message: "Invoice not found" });
    }

    const pdf = await PDFDocument.create();
    const regular = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    const pageSize = [595.28, 841.89];
    const navy = rgb(0.08, 0.16, 0.28);
    const muted = rgb(0.38, 0.43, 0.5);
    const pale = rgb(0.94, 0.96, 0.98);
    let page = pdf.addPage(pageSize);
    let y = page.getHeight() - 48;

    const ensureSpace = (height) => {
      if (y - height < 48) {
        page = pdf.addPage(pageSize);
        y = page.getHeight() - 48;
      }
    };
    const drawText = (value, x, top, size = 10, font = regular, color = navy) => {
      page.drawText(pdfText(value), { x, y: top - size, size, font, color, maxWidth: page.getWidth() - x - 42 });
    };
    const paragraph = (value, x, maxWidth, size = 10, font = regular, color = navy) => {
      const lines = wrapText(value, font, size, maxWidth);
      ensureSpace(lines.length * (size + 4));
      for (const line of lines) {
        drawText(line, x, y, size, font, color);
        y -= size + 4;
      }
    };
    const rule = (top, color = pale) => page.drawLine({ start: { x: 42, y: top }, end: { x: page.getWidth() - 42, y: top }, thickness: 1, color });
    const money = (amount) => `${pdfText(invoice.currency || "INR")} ${Number(amount || 0).toFixed(2)}`;
    const dateText = (date) => date ? new Date(date).toLocaleDateString("en-GB", { timeZone: "UTC" }) : "Not specified";

    page.drawRectangle({ x: 0, y: page.getHeight() - 104, width: page.getWidth(), height: 104, color: navy });
    drawText("DIGITAL HEROES", 42, page.getHeight() - 42, 18, bold, rgb(1, 1, 1));
    drawText("INVOICE", page.getWidth() - 142, page.getHeight() - 48, 22, bold, rgb(1, 1, 1));
    drawText(`Invoice No. ${invoice.invoiceNumber}`, page.getWidth() - 220, page.getHeight() - 77, 9, regular, rgb(1, 1, 1));
    drawText(`Issued ${dateText(invoice.issuedAt)}`, 42, page.getHeight() - 122, 9, regular, muted);
    drawText(`Payment status: ${invoice.paymentStatus}`, 42, page.getHeight() - 140, 10, bold);
    drawText(`Due date: ${dateText(invoice.dueDate)}`, 42, page.getHeight() - 158, 10, regular);
    y = page.getHeight() - 194;

    drawText("BILL TO", 42, y, 9, bold, muted);
    drawText("ORDER DETAILS", 315, y, 9, bold, muted);
    y -= 21;
    const address = invoice.customer.address || {};
    const customerLines = [invoice.customer.name, invoice.customer.email, invoice.customer.phone,
      [address.street, address.city, address.state, address.postalCode, address.country].filter(Boolean).join(", ")].filter(Boolean);
    const orderLines = [
      `Order ${invoice.order.orderNumber}`,
      invoice.order.product?.name || "Product details unavailable",
      `Quantity ${invoice.order.configuration?.quantity ?? "Not specified"}`,
      invoice.order.configuration?.material ? `Material ${invoice.order.configuration.material}` : "",
      invoice.order.configuration?.size ? `Size ${invoice.order.configuration.size.width} x ${invoice.order.configuration.size.height} ${invoice.order.configuration.size.unit || ""}` : "",
    ].filter(Boolean);
    const infoStart = y;
    for (const line of customerLines) {
      drawText(line, 42, y, 10);
      y -= 15;
    }
    y = infoStart;
    for (const line of orderLines) {
      drawText(line, 315, y, 10);
      y -= 15;
    }
    y = Math.min(y, infoStart - customerLines.length * 15, infoStart - orderLines.length * 15) - 24;
    ensureSpace(76);
    rule(y);
    y -= 20;
    drawText("ITEM", 42, y, 9, bold, muted);
    drawText("QTY", 350, y, 9, bold, muted);
    drawText("UNIT PRICE", 402, y, 9, bold, muted);
    drawText("AMOUNT", 492, y, 9, bold, muted);
    y -= 18;
    rule(y + 5);

    const description = [invoice.order.product?.name || "Order item", invoice.order.product?.description, invoice.order.design?.name].filter(Boolean).join(" — ");
    const quantity = Number(invoice.order.configuration?.quantity || 0);
    const lineHeight = Math.max(28, wrapText(description, regular, 10, 285).length * 14);
    ensureSpace(lineHeight + 110);
    paragraph(description, 42, 285, 10);
    const rowTop = y + lineHeight;
    drawText(quantity || "—", 350, rowTop, 10);
    drawText(money(invoice.order.pricing?.unitPrice), 402, rowTop, 9);
    const grossSubtotal = Number(invoice.subtotal || 0) + Number(invoice.discountAmount || 0);
    drawText(money(grossSubtotal), 492, rowTop, 9);
    y = Math.min(y - 8, rowTop - lineHeight) - 12;
    rule(y);
    y -= 22;

    const labelX = 360;
    const amountX = 492;
    const totals = [
      ["Subtotal", grossSubtotal],
      ["Discount", -Number(invoice.discountAmount || 0)],
      ["Tax", Number(invoice.taxAmount || 0)],
    ];
    for (const [label, amount] of totals) {
      ensureSpace(20);
      drawText(label, labelX, y, 10, regular, muted);
      drawText(`${amount < 0 ? "-" : ""}${money(Math.abs(amount))}`, amountX, y, 10);
      y -= 18;
    }
    ensureSpace(34);
    page.drawRectangle({ x: 344, y: y - 9, width: page.getWidth() - 386, height: 30, color: pale });
    drawText("TOTAL", labelX + 8, y + 12, 11, bold);
    drawText(money(invoice.totalAmount), amountX + 1, y + 12, 11, bold);

    const pages = pdf.getPages();
    pages.forEach((pdfPage, index) => {
      pdfPage.drawText(`Digital Heroes | ${index + 1} / ${pages.length}`, {
        x: 42, y: 24, size: 8, font: regular, color: muted,
      });
    });
    const bytes = await pdf.save();
    const filename = `Invoice-${safeFilename(invoice.invoiceNumber)}.pdf`;
    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(bytes.length),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    return res.status(200).send(Buffer.from(bytes));
  } catch (error) { next(error); }
};

// Update Invoice
export const updateInvoice = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Valid invoice ID is required" });
    const invoice = await Invoice.findById(req.params.id);

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found",
      });
    }

    if (Object.prototype.hasOwnProperty.call(req.body, "dueDate")) {
      const dueDate = req.body.dueDate === null || req.body.dueDate === "" ? null : new Date(req.body.dueDate);
      if (dueDate && Number.isNaN(dueDate.getTime())) return res.status(400).json({ success: false, message: "Due date is invalid" });
      invoice.dueDate = dueDate;
    }
    if (Object.prototype.hasOwnProperty.call(req.body, "invoiceNumber")) {
      if (typeof req.body.invoiceNumber !== "string" || !req.body.invoiceNumber.trim() || req.body.invoiceNumber.trim().length > 100) {
        return res.status(400).json({ success: false, message: "Invoice number must be a non-empty string of at most 100 characters" });
      }
      invoice.invoiceNumber = req.body.invoiceNumber.trim();
    }
    const order = await Order.findById(invoice.order);
    if (!order || String(order.customer) !== String(invoice.customer)) {
      return res.status(409).json({ success: false, message: "Invoice order association is invalid" });
    }
    invoice.paymentStatus = order.paymentStatus;
    await invoice.save();

    res.status(200).json({
      success: true,
      message: "Invoice updated successfully",
      data: invoice,
    });
  } catch (error) {
    next(error);
  }
};
