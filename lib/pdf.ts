import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { formatCurrency } from "@/lib/format";

type InventoryPdfProduct = {
  name: string;
  sku: string;
  unit: string;
  stock: number;
  salePrice: number;
  isActive: boolean;
};

type QuotationPdfData = {
  folio: string;
  customerName?: string;
  notes?: string;
  sellerName: string;
  createdAt: Date;
  items: {
    name: string;
    sku: string;
    unit: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
    available: boolean;
  }[];
  total: number;
};

function fitText(text: string, maxWidth: number, font: Awaited<ReturnType<PDFDocument["embedFont"]>>, size: number) {
  if (font.widthOfTextAtSize(text, size) <= maxWidth) return text;
  let next = text;
  while (next.length > 1 && font.widthOfTextAtSize(`${next}...`, size) > maxWidth) {
    next = next.slice(0, -1);
  }
  return `${next}...`;
}

export async function createInventoryPdf(products: InventoryPdfProduct[]) {
  const pdfDoc = await PDFDocument.create();
  let page = pdfDoc.addPage([842, 595]);
  const { width, height } = page.getSize();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const logoBytes = await readFile(path.join(process.cwd(), "public", "logo-las-torres.png"));
  const logo = await pdfDoc.embedPng(logoBytes);
  const totalInventory = products.reduce(
    (sum, product) => sum + product.stock * product.salePrice,
    0
  );

  let y = height - 60;

  page.drawImage(logo, { x: 40, y: height - 92, width: 118, height: 58 });
  page.drawText("Inventario - Deposito Dental Las Torres", {
    x: 180,
    y: height - 54,
    size: 18,
    font: bold,
    color: rgb(0.05, 0.14, 0.24),
  });
  page.drawText(`Generado: ${new Date().toLocaleString("es-MX")}`, {
    x: 180,
    y: height - 78,
    size: 10,
    font,
    color: rgb(0.32, 0.39, 0.47),
  });
  page.drawText(`Valor estimado: ${formatCurrency(totalInventory)}`, {
    x: width - 230,
    y: height - 78,
    size: 10,
    font: bold,
    color: rgb(0.04, 0.43, 0.49),
  });

  y -= 70;

  const headers = ["Producto", "SKU", "Unidad", "Stock", "Precio", "Estado"];
  const columns = [42, 318, 454, 535, 610, 705];

  function drawHeader() {
    page.drawRectangle({
      x: 36,
      y: y - 8,
      width: width - 72,
      height: 26,
      color: rgb(0.04, 0.43, 0.49),
    });
    headers.forEach((header, index) => {
      page.drawText(header, {
        x: columns[index],
        y,
        size: 9,
        font: bold,
        color: rgb(1, 1, 1),
      });
    });
    y -= 28;
  }

  drawHeader();

  for (const product of products) {
    if (y < 52) {
      page = pdfDoc.addPage([842, 595]);
      y = height - 52;
      drawHeader();
    }

    const row = [
      product.name.slice(0, 48),
      product.sku.slice(0, 18),
      product.unit.slice(0, 12),
      String(product.stock),
      formatCurrency(product.salePrice),
      product.isActive ? "Activo" : "Inactivo",
    ];

    row.forEach((text, index) => {
      page.drawText(text, {
        x: columns[index],
        y,
        size: 8,
        font,
        color: rgb(0.09, 0.12, 0.18),
      });
    });
    y -= 20;
  }

  return Buffer.from(await pdfDoc.save());
}

export async function createQuotationPdf(data: QuotationPdfData) {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`Cotizacion ${data.folio} - Deposito Dental Las Torres`);
  pdfDoc.setAuthor("Deposito Dental Las Torres");

  const pageSize: [number, number] = [595, 842];
  let page = pdfDoc.addPage(pageSize);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const logoBytes = await readFile(path.join(process.cwd(), "public", "logo-las-torres.png"));
  const logo = await pdfDoc.embedPng(logoBytes);
  const date = new Intl.DateTimeFormat("es-MX", {
    dateStyle: "long",
    timeZone: process.env.TZ || "America/Mazatlan",
  }).format(data.createdAt);

  const drawBrandHeader = () => {
    page.drawImage(logo, { x: 38, y: 750, width: 132, height: 65 });
    page.drawText("COTIZACION", {
      x: 392,
      y: 787,
      size: 20,
      font: bold,
      color: rgb(0.03, 0.48, 0.58),
    });
    page.drawText(data.folio, {
      x: 392,
      y: 766,
      size: 10,
      font: bold,
      color: rgb(0.09, 0.12, 0.18),
    });
    page.drawLine({
      start: { x: 38, y: 738 },
      end: { x: 557, y: 738 },
      thickness: 1,
      color: rgb(0.83, 0.88, 0.91),
    });
  };

  const drawTableHeader = (y: number) => {
    page.drawRectangle({ x: 38, y: y - 8, width: 519, height: 27, color: rgb(0.04, 0.43, 0.49) });
    const headers = [
      ["Producto", 46],
      ["Cantidad", 333],
      ["Precio", 410],
      ["Subtotal", 491],
    ] as const;
    for (const [label, x] of headers) {
      page.drawText(label, { x, y, size: 9, font: bold, color: rgb(1, 1, 1) });
    }
  };

  drawBrandHeader();
  page.drawText("Deposito Dental Las Torres", { x: 38, y: 711, size: 13, font: bold, color: rgb(0.05, 0.14, 0.24) });
  page.drawText(`Fecha: ${date}`, { x: 38, y: 692, size: 9, font, color: rgb(0.34, 0.4, 0.48) });
  page.drawText(`Elaboro: ${fitText(data.sellerName, 185, font, 9)}`, { x: 340, y: 692, size: 9, font, color: rgb(0.34, 0.4, 0.48) });

  page.drawRectangle({ x: 38, y: 633, width: 519, height: 42, color: rgb(0.95, 0.98, 0.98) });
  page.drawText("CLIENTE", { x: 50, y: 657, size: 8, font: bold, color: rgb(0.04, 0.43, 0.49) });
  page.drawText(fitText(data.customerName || "Publico en general", 485, bold, 11), {
    x: 50,
    y: 641,
    size: 11,
    font: bold,
    color: rgb(0.08, 0.12, 0.18),
  });

  let y = 603;
  drawTableHeader(y);
  y -= 31;

  for (const item of data.items) {
    if (y < 135) {
      page = pdfDoc.addPage(pageSize);
      drawBrandHeader();
      y = 706;
      drawTableHeader(y);
      y -= 31;
    }

    const availability = item.available ? "Disponible" : "Sujeto a disponibilidad";
    page.drawText(fitText(item.name, 270, bold, 9), { x: 46, y, size: 9, font: bold, color: rgb(0.08, 0.12, 0.18) });
    page.drawText(`${fitText(item.sku, 90, font, 7)} | ${fitText(item.unit, 70, font, 7)} | ${availability}`, {
      x: 46,
      y: y - 12,
      size: 7,
      font,
      color: item.available ? rgb(0.34, 0.4, 0.48) : rgb(0.72, 0.37, 0.05),
    });
    page.drawText(String(item.quantity), { x: 350, y, size: 9, font: bold, color: rgb(0.08, 0.12, 0.18) });
    page.drawText(fitText(formatCurrency(item.unitPrice), 72, font, 9), { x: 410, y, size: 9, font, color: rgb(0.08, 0.12, 0.18) });
    page.drawText(fitText(formatCurrency(item.subtotal), 62, bold, 9), { x: 491, y, size: 9, font: bold, color: rgb(0.08, 0.12, 0.18) });
    page.drawLine({ start: { x: 38, y: y - 20 }, end: { x: 557, y: y - 20 }, thickness: 0.5, color: rgb(0.89, 0.92, 0.94) });
    y -= 34;
  }

  if (y < 150) {
    page = pdfDoc.addPage(pageSize);
    drawBrandHeader();
    y = 700;
  }

  page.drawRectangle({ x: 350, y: y - 48, width: 207, height: 58, color: rgb(0.05, 0.14, 0.24) });
  page.drawText("TOTAL", { x: 365, y: y - 13, size: 9, font: bold, color: rgb(0.65, 0.93, 0.96) });
  page.drawText(fitText(formatCurrency(data.total), 175, bold, 20), { x: 365, y: y - 38, size: 20, font: bold, color: rgb(1, 1, 1) });

  const note = data.notes?.trim() || "Precios expresados en MXN. Cotizacion valida por 7 dias y sujeta a disponibilidad de inventario.";
  page.drawText("Notas", { x: 38, y: y - 3, size: 9, font: bold, color: rgb(0.04, 0.43, 0.49) });
  page.drawText(fitText(note.replaceAll("\n", " "), 290, font, 8), { x: 38, y: y - 19, size: 8, font, color: rgb(0.34, 0.4, 0.48) });

  const pages = pdfDoc.getPages();
  pages.forEach((pdfPage, index) => {
    pdfPage.drawLine({ start: { x: 38, y: 52 }, end: { x: 557, y: 52 }, thickness: 0.5, color: rgb(0.83, 0.88, 0.91) });
    pdfPage.drawText("Deposito Dental Las Torres | Documento informativo, no representa una venta.", {
      x: 38,
      y: 35,
      size: 7,
      font,
      color: rgb(0.42, 0.48, 0.55),
    });
    pdfPage.drawText(`Pagina ${index + 1} de ${pages.length}`, { x: 500, y: 35, size: 7, font, color: rgb(0.42, 0.48, 0.55) });
  });

  return Buffer.from(await pdfDoc.save());
}
