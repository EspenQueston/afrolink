import React, { Suspense } from 'react';
import { AdminTeamManager } from '@/components/admin-team-manager';

export default function AdminTeamPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs font-semibold text-[#5F6E66]">Loading team…</div>}>
      <AdminTeamManager />
    </Suspense>
  );
}
