import React from 'react';
import { AdminAccountManager } from '@/components/admin-account-manager';

export default function AdminAccountPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white">
          My Admin Account
        </h1>
        <p className="text-xs text-[#5F6E66] dark:text-[#8FA49A]">
          Manage your administrator profile, security roles, and active sessions.
        </p>
      </div>
      <AdminAccountManager />
    </div>
  );
}
