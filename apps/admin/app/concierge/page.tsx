import React from 'react';
import { AdminConciergeManager } from '@/components/admin-concierge-manager';

export default function AdminMessagingPage() {
  const webUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3100';

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white">
          Messaging
        </h1>
      </div>
      <AdminConciergeManager webUrl={webUrl} />
    </div>
  );
}
