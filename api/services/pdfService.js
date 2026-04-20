const PDFDocument = require('pdfkit');
const fs = require('fs');
const QRCode = require('qrcode');
const path = require('path');

const pdfDir = path.join(__dirname, '../../uploads/pdfs');
if (!fs.existsSync(pdfDir)) fs.mkdirSync(pdfDir, { recursive: true });

async function generateOrderPDF(order, items) {
  return new Promise(async (resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50 });
      const filename = `order_${order.orderNumber}.pdf`;
      const filepath = path.join(pdfDir, filename);
      const writeStream = fs.createWriteStream(filepath);
      doc.pipe(writeStream);

      doc.fontSize(20).font('Helvetica-Bold').text('Condor Electronics', { align: 'center' });
      doc.fontSize(10).font('Helvetica').text('Supply Chain Management System', { align: 'center' });
      doc.moveDown();

      const createdAtSafe = order.createdAt ? new Date(order.createdAt).toLocaleDateString() : new Date().toLocaleDateString();
      doc.fontSize(12).text(`Order Number: ${order.orderNumber}`, { align: 'right' });
      doc.text(`Date: ${createdAtSafe}`, { align: 'right' });
      doc.moveDown();

      doc.fontSize(12).font('Helvetica-Bold').text('Distributor Information');
      doc.fontSize(10).font('Helvetica').text(`Distributor ID: ${order.distributorId}`);
      doc.text(`Status: ${order.status}`);
      doc.moveDown();

      doc.fontSize(12).font('Helvetica-Bold').text('Products Ordered');
      doc.moveDown(0.5);
      doc.fontSize(10).font('Helvetica-Bold');
      doc.text('Product Model', 50, doc.y, { width: 200, continued: true });
      doc.text('Quantity', 250, doc.y, { width: 100, continued: true });
      doc.text('Unit Price (DZD)', 350, doc.y, { width: 100, continued: true });
      doc.text('Total (DZD)', 450, doc.y, { width: 100 });
      doc.moveDown();
      doc.font('Helvetica');
      for (const item of items) {
        const total = item.unitPrice * item.quantity;
        doc.text(item.productModel, 50, doc.y, { width: 200, continued: true });
        doc.text(item.quantity.toString(), 250, doc.y, { width: 100, continued: true });
        doc.text(item.unitPrice.toString(), 350, doc.y, { width: 100, continued: true });
        doc.text(total.toString(), 450, doc.y, { width: 100 });
        doc.moveDown(0.5);
      }
      doc.moveDown();
      doc.fontSize(12).font('Helvetica-Bold').text(`Total Amount: ${order.totalAmount} DZD`, { align: 'right' });
      doc.moveDown();

      const qrData = JSON.stringify({ orderNumber: order.orderNumber, url: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/track/${order.orderNumber}`, status: order.status });
      const qrImage = await QRCode.toDataURL(qrData);
      doc.image(qrImage, 250, doc.y, { width: 100 });
      doc.moveDown(5);
      doc.fontSize(8).text('Scan this QR code to track your order', { align: 'center' });
      doc.moveDown();
      doc.fontSize(8).text('Condor Electronics - Official Document', { align: 'center' });
      doc.end();

      writeStream.on('finish', () => resolve({ filename, filepath, url: `/uploads/pdfs/${filename}` }));
      writeStream.on('error', reject);
    } catch (error) {
      console.error('PDF generation error:', error);
      reject(error);
    }
  });
}

module.exports = { generateOrderPDF };