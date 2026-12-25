import React from 'react';
import { AdminModerationManager } from '@/components/admin-moderation-manager';

export default function AdminModerationPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white">
          Modération, Avis Vérifiés & Signalements
        </h1>
      </div>
      <AdminModerationManager />
    </div>
  );
}
