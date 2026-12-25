import React from 'react';
import { AdminVerificationsManager } from '@/components/admin-verifications-manager';

export default function AdminVerificationsPage() {
  const webUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3100';

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white">
          KYB Verification Queue
        </h1>
      </div>
      <AdminVerificationsManager webUrl={webUrl} />
    </div>
  );
}
