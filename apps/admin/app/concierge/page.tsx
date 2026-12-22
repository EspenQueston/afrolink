import React from 'react';
import { AdminConciergeManager } from '@/components/admin-concierge-manager';

export default function AdminConciergePage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white">
          Concierge Inbox
        </h1>
        <p className="text-xs text-[#5F6E66] dark:text-[#8FA49A]">
          Buyer inquiries for unclaimed listings & Guangdong markets (strictly isolated from claimed partner chats).
        </p>
      </div>
      <AdminConciergeManager />
    </div>
  );
}
