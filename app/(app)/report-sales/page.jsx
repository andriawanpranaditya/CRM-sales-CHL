'use client';
import ReportSlide from '@/components/ReportSlide';
import { htmlReportSales } from '@/lib/report-sales-doc';

// ===== Report Sales (menu Laporan; dulu "Laporan Bulanan") — sales, transaksi & prospek closing (target tahun depan hanya di Presentasi Rakor) =====
// Periode bebas + pilihan project. Bagian marketing ada di Report Marketing.
export default function ReportSalesPage() {
  return <ReportSlide jenis="sales" apiUrl="/api/laporan-bulanan" judul="Report Sales" dokumen={htmlReportSales} />;
}
