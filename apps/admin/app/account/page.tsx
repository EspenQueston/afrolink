import React from 'react';
import { AdminAccountManager } from '@/components/admin-account-manager';

export default function AdminAccountPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white">
          My Admin Account
        </h1>
      </div>
      <AdminAccountManager />
    </div>
  );
}
