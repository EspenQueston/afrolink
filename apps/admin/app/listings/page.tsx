import React, { Suspense } from 'react';
import { AdminListingsManager } from '@/components/admin-listings-manager';

export default function AdminListingsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs font-semibold text-[#5F6E66]">Loading places…</div>}>
      <AdminListingsManager />
    </Suspense>
  );
}
