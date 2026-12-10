'use client';
import ReportSlide from '@/components/ReportSlide';
import { htmlReportMarketing } from '@/lib/report-marketing-doc';

// ===== Report Marketing (menu Laporan) — iklan, organik, kanal, campaign, audiens, Google, website, konten, kualitas lead =====
// Periode bebas + pilihan project. Sementara khusus akun Head of Sales & Marketing.
export default function ReportMarketingPage() {
  return <ReportSlide jenis="marketing" apiUrl="/api/report-marketing" judul="Report Marketing" dokumen={htmlReportMarketing} />;
}
