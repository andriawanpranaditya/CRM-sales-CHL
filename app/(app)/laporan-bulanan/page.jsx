'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

// Menu "Laporan Bulanan" sudah dipecah menjadi Report Sales & Report Marketing — tautan lama diarahkan ke Report Sales.
export default function LaporanBulananLama() {
  const router = useRouter();
  useEffect(() => { router.replace('/report-sales'); }, [router]);
  return <div className="loading">Membuka Report Sales…</div>;
}
