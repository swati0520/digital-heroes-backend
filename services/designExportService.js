import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { PDFDocument } from "pdf-lib";

const EXPORT_DIR = path.resolve(fileURLToPath(new URL("../uploads/design-exports/", import.meta.url)));
const DPI = 300;
const MAX_PIXELS = 40_000_000;
const MAX_EMBEDDED_IMAGE_BYTES = 12 * 1024 * 1024;
const pixelsPerUnit = { px: 1, mm: DPI / 25.4, cm: DPI / 2.54, inch: DPI };
const pointsPerUnit = { mm: 72 / 25.4, cm: 72 / 2.54, inch: 72, px: 72 / 96 };
const invalidExport = (message) => Object.assign(new Error(message), { statusCode: 422 });

const escapeXml = (value = "") =>
  String(value).replace(/[<>&"']/g, (char) => ({
    "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;",
  })[char]);

const finiteNumber = (value, fallback, label, { min = -Infinity, max = Infinity } = {}) => {
  const number = value === undefined || value === null || value === "" ? fallback : Number(value);
  if (!Number.isFinite(number) || number < min || number > max) throw invalidExport(`Invalid design element ${label}`);
  return number;
};

const validatePaint = (value, fallback) => {
  if (value === undefined || value === null || value === "") return fallback;
  const paint = String(value).trim();
  const isHex = /^#[0-9a-f]{3,4}(?:[0-9a-f]{2}){0,2}$/i.test(paint);
  const isName = /^(?:none|transparent|[a-z]{1,20})$/i.test(paint);
  const isRgb = /^rgba?\(\s*[\d.%]+\s*,\s*[\d.%]+\s*,\s*[\d.%]+(?:\s*,\s*[\d.]+)?\s*\)$/i.test(paint);
  if (!isHex && !isName && !isRgb) throw invalidExport("Unsupported design color value");
  return paint;
};

const validateCanvas = (canvas, printArea) => {
  if (!canvas || !["px", "mm", "cm", "inch"].includes(canvas.unit)) {
    throw invalidExport("Invalid canvas configuration");
  }
  const canvasWidth = finiteNumber(canvas.width, null, "canvas width", { min: Number.EPSILON });
  const canvasHeight = finiteNumber(canvas.height, null, "canvas height", { min: Number.EPSILON });
  if (!printArea) throw invalidExport("Print area is required for export");
  const width = finiteNumber(printArea.width, null, "print area width", { min: Number.EPSILON });
  const height = finiteNumber(printArea.height, null, "print area height", { min: Number.EPSILON });
  if (width > canvasWidth || height > canvasHeight) throw invalidExport("Print area cannot exceed canvas dimensions");
  const pixelWidth = Math.round(width * pixelsPerUnit[canvas.unit]);
  const pixelHeight = Math.round(height * pixelsPerUnit[canvas.unit]);
  if (!pixelWidth || !pixelHeight || pixelWidth * pixelHeight > MAX_PIXELS) throw invalidExport("Export dimensions are too large");
  return { width, height, pixelWidth, pixelHeight, unit: canvas.unit };
};

const renderElement = (element, uploadedFiles = []) => {
  if (!element || typeof element !== "object" || Array.isArray(element)) throw invalidExport("Invalid design element");
  const x = finiteNumber(element.x, 0, "x position");
  const y = finiteNumber(element.y, 0, "y position");
  const width = finiteNumber(element.width, 0, "width", { min: 0 });
  const height = finiteNumber(element.height, 0, "height", { min: 0 });
  const rotation = finiteNumber(element.rotation, 0, "rotation");
  const opacity = finiteNumber(element.opacity, 1, "opacity", { min: 0, max: 1 });
  const transform = rotation ? ` transform="rotate(${rotation} ${x + width / 2} ${y + height / 2})"` : "";
  const fill = escapeXml(validatePaint(element.fill ?? element.color, "#000000"));
  const stroke = escapeXml(validatePaint(element.stroke, "none"));
  const strokeWidth = finiteNumber(element.strokeWidth, 0, "stroke width", { min: 0 });

  switch (element.type) {
    case "text": {
      const fontSize = finiteNumber(element.fontSize, 24, "font size", { min: Number.EPSILON, max: 2048 });
      const fontWeight = element.fontWeight ?? "normal";
      if (!(["normal", "bold", "lighter", "bolder"].includes(fontWeight) || /^(100|200|300|400|500|600|700|800|900)$/.test(String(fontWeight)))) {
        throw invalidExport("Unsupported text font weight");
      }
      const anchor = ["start", "middle", "end"].includes(element.textAnchor) ? element.textAnchor : "start";
      const text = element.text ?? element.content ?? "";
      return `<text x="${x}" y="${y + fontSize}" font-family="${escapeXml(element.fontFamily || "Arial")}" font-size="${fontSize}" font-weight="${fontWeight}" fill="${fill}" opacity="${opacity}" text-anchor="${anchor}"${transform}>${escapeXml(text)}</text>`;
    }
    case "rect":
    case "rectangle": {
      if (width <= 0 || height <= 0) throw invalidExport("Rectangle width and height must be positive");
      const radius = finiteNumber(element.radius, 0, "corner radius", { min: 0 });
      return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" opacity="${opacity}"${transform}/>`;
    }
    case "circle": {
      if (width <= 0 || height <= 0) throw invalidExport("Circle dimensions must be positive");
      const radius = finiteNumber(element.radius, Math.min(width, height) / 2, "circle radius", { min: 0 });
      return `<circle cx="${x + width / 2}" cy="${y + height / 2}" r="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" opacity="${opacity}"${transform}/>`;
    }
    case "line": {
      const x2 = finiteNumber(element.x2, x + width, "line x2");
      const y2 = finiteNumber(element.y2, y + height, "line y2");
      const lineWidth = finiteNumber(element.strokeWidth, 1, "line width", { min: Number.EPSILON });
      return `<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="${escapeXml(validatePaint(element.stroke ?? element.color, "#000000"))}" stroke-width="${lineWidth}" opacity="${opacity}"${transform}/>`;
    }
    case "image": {
      const uploadedFile = uploadedFiles.find((file) =>
        (element.uploadedFileId && String(file._id) === String(element.uploadedFileId)) ||
        (element.fileName && file.fileName === element.fileName) ||
        (element.fileUrl && file.fileUrl === element.fileUrl) ||
        (element.src && file.fileUrl === element.src)
      );
      const source = [element.src, element.dataUrl].find((value) => typeof value === "string" && value.startsWith("data:image/")) || uploadedFile?.fileUrl;
      if (width <= 0 || height <= 0) throw invalidExport("Image dimensions must be positive");
      const match = typeof source === "string" && source.match(/^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/);
      if (!match) throw invalidExport("Image elements must contain an embedded PNG/JPEG data URI");
      const imageBytes = Buffer.from(match[2], "base64");
      const normalizedBase64 = match[2].replace(/=+$/, "");
      if (imageBytes.toString("base64").replace(/=+$/, "") !== normalizedBase64) throw invalidExport("Embedded design image contains invalid base64 data");
      if (imageBytes.length > MAX_EMBEDDED_IMAGE_BYTES) throw invalidExport("Embedded design image is too large");
      const validSignature = match[1] === "png"
        ? imageBytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        : imageBytes[0] === 0xff && imageBytes[1] === 0xd8 && imageBytes[2] === 0xff;
      if (!validSignature) throw invalidExport("Embedded image does not match its declared format");
      return `<image x="${x}" y="${y}" width="${width}" height="${height}" href="${source}" preserveAspectRatio="xMidYMid meet" opacity="${opacity}"${transform}/>`;
    }
    default:
      throw invalidExport(`Unsupported design element type: ${String(element.type)}`);
  }
};

const createDesignSvg = (design, area) => {
  if (!Array.isArray(design.elements)) throw invalidExport("Design elements must be an array");
  const uploadedFiles = Array.isArray(design.uploadedFiles) ? design.uploadedFiles : [];
  const elements = design.elements.map((element) => renderElement(element, uploadedFiles)).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${area.pixelWidth}" height="${area.pixelHeight}" viewBox="0 0 ${area.width} ${area.height}"><rect width="100%" height="100%" fill="#ffffff"/>${elements}</svg>`;
};

const prepareExport = async (design, extension) => {
  if (!design?.canvas || !design?._id) throw invalidExport("Invalid design");
  const area = validateCanvas(design.canvas, design.printArea);
  const svg = createDesignSvg(design, area);
  const pngBuffer = await sharp(Buffer.from(svg), { limitInputPixels: MAX_PIXELS })
    .png()
    .withMetadata({ density: area.unit === "px" ? 96 : DPI })
    .toBuffer();
  await fs.mkdir(EXPORT_DIR, { recursive: true });
  const filename = `${design._id}-${randomUUID()}.${extension}`;
  const filePath = path.join(EXPORT_DIR, filename);

  if (extension === "png") {
    await fs.writeFile(filePath, pngBuffer, { flag: "wx" });
    return { filename, filePath, contentType: "image/png" };
  }

  const pdf = await PDFDocument.create();
  const image = await pdf.embedPng(pngBuffer);
  const factor = pointsPerUnit[area.unit];
  const pageWidth = area.width * factor;
  const pageHeight = area.height * factor;
  const page = pdf.addPage([pageWidth, pageHeight]);
  page.drawImage(image, { x: 0, y: 0, width: pageWidth, height: pageHeight });
  await fs.writeFile(filePath, await pdf.save(), { flag: "wx" });
  return { filename, filePath, contentType: "application/pdf" };
};

export const exportDesignPNG = (design) => prepareExport(design, "png");
export const exportDesignPDF = (design) => prepareExport(design, "pdf");
