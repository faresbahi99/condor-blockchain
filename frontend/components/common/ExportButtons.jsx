// frontend/components/common/ExportButtons.jsx
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

export default function ExportButtons({ data, filename = 'report' }) {
  const exportToPDF = () => {
    const doc = new jsPDF();
    doc.text(`${filename.toUpperCase()} Report`, 14, 10);
    autoTable(doc, {
      head: [['Metric', 'Value']],
      body: Object.entries(data).map(([key, val]) => [key, val]),
      startY: 20,
    });
    doc.save(`${filename}.pdf`);
  };

  const exportToExcel = () => {
    const ws = XLSX.utils.json_to_sheet([data]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Report');
    XLSX.writeFile(wb, `${filename}.xlsx`);
  };

  return (
    <div className="space-x-2">
      <button onClick={exportToPDF} className="bg-red-600 text-white px-3 py-1 rounded text-sm hover:bg-red-700">
        Export PDF
      </button>
      <button onClick={exportToExcel} className="bg-green-600 text-white px-3 py-1 rounded text-sm hover:bg-green-700">
        Export Excel
      </button>
    </div>
  );
}