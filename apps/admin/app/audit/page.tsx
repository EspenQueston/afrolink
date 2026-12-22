import React from 'react';
import { AdminAuditManager } from '@/components/admin-audit-manager';

export default function AdminAuditPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white">
          Audit Logs & Staff RBAC
        </h1>
        <p className="text-xs text-[#5F6E66] dark:text-[#8FA49A]">
          Append-only traceability across security, routing, moderation, finance, and content operations.
        </p>
      </div>
      <AdminAuditManager />
    </div>
  );
}
