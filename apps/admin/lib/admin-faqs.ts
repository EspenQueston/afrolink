import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface AdminMessagingFaq {
  id: string;
  /** Slash command without leading slash, e.g. "tarifs" -> "/tarifs" */
  shortcut: string;
  title: string;
  body: string;
  category: string;
  updatedAt: string;
}

const FAQ_STORE_KEY = '__afrolinkAdminMessagingFaqsV1';

const DEFAULT_FAQS: Omit<AdminMessagingFaq, 'id' | 'updatedAt'>[] = [
  {
    shortcut: 'tarifs',
    title: 'Freight & Cargo Rates',
    category: 'Freight',
    body: 'Hello! Freight rates depend on destination country, city, and shipping mode (Air Cargo, Express, or Sea LCL). Please share your destination city, estimated weight (kg) or volume (CBM), and product type so we can give you an accurate quote.'
  },
  {
    shortcut: 'entrepot',
    title: 'Guangzhou Warehouse Drop-off',
    category: 'Freight',
    body: 'Before shipping parcels to a Guangzhou warehouse, clearly label every carton with: shipping mode (Air / Express / Sea), your full name, phone number, destination country & city. Collect-on-delivery (到付) parcels are refused.'
  },
  {
    shortcut: 'claim',
    title: 'Claim Your Business Listing',
    category: 'Partners',
    body: 'Is this your company? You can claim this listing in the AfroLink Partner Portal to receive buyer messages directly and manage your rates. Visit /fr/partner/join to submit your KYB verification.'
  },
  {
    shortcut: 'kyb',
    title: 'Partner KYB Verification',
    category: 'Partners',
    body: 'To obtain the AfroLink Verified badge, submit your business license, official WeChat/WhatsApp contact, and warehouse/office address in your Partner Portal. Verification takes 24 to 48 business hours.'
  },
  {
    shortcut: 'horaires',
    title: 'Support Hours & SLA',
    category: 'General',
    body: 'AfroLink Guangdong Desk is online Monday–Saturday, 09:00–19:00 (GMT+8, Guangzhou time). Leave your message or listing card here and our team will reply promptly.'
  }
];

function resolveFaqFilePath(): string {
  const cwd = process.cwd();
  // Keep file at monorepo root (next to .afrolink-memory-store.json)
  if (cwd.endsWith('apps\\admin') || cwd.endsWith('apps/admin')) {
    return path.resolve(cwd, '..', '..', '.afrolink-admin-faqs.json');
  }
  return path.resolve(cwd, '.afrolink-admin-faqs.json');
}

function getGlobalCache(): AdminMessagingFaq[] | null {
  const g = globalThis as unknown as Record<string, AdminMessagingFaq[] | undefined>;
  return g[FAQ_STORE_KEY] ?? null;
}

function setGlobalCache(items: AdminMessagingFaq[]): void {
  const g = globalThis as unknown as Record<string, AdminMessagingFaq[] | undefined>;
  g[FAQ_STORE_KEY] = items;
}

function persistFaqs(items: AdminMessagingFaq[]): void {
  setGlobalCache(items);
  try {
    fs.writeFileSync(resolveFaqFilePath(), JSON.stringify(items, null, 2), 'utf8');
  } catch {
    // Non-fatal in read-only environments
  }
}

export function listAdminMessagingFaqs(): AdminMessagingFaq[] {
  const cached = getGlobalCache();
  if (cached) return cached;

  const filePath = resolveFaqFilePath();
  try {
    if (fs.existsSync(filePath)) {
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as AdminMessagingFaq[];
      if (Array.isArray(raw) && raw.length > 0) {
        setGlobalCache(raw);
        return raw;
      }
    }
  } catch {
    // Fall back to defaults
  }

  const now = new Date().toISOString();
  const seeded: AdminMessagingFaq[] = DEFAULT_FAQS.map((item) => ({
    ...item,
    id: crypto.randomUUID(),
    updatedAt: now
  }));
  persistFaqs(seeded);
  return seeded;
}

export function normalizeShortcut(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^\/+/, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

export function upsertAdminMessagingFaq(input: {
  id?: string;
  shortcut: string;
  title: string;
  body: string;
  category?: string;
}): AdminMessagingFaq {
  const items = [...listAdminMessagingFaqs()];
  const shortcut = normalizeShortcut(input.shortcut);
  const now = new Date().toISOString();
  const category = (input.category?.trim() || 'General').slice(0, 32);

  if (input.id) {
    const idx = items.findIndex((f) => f.id === input.id);
    if (idx >= 0) {
      const updated: AdminMessagingFaq = {
        ...items[idx]!,
        shortcut,
        title: input.title.trim(),
        body: input.body.trim(),
        category,
        updatedAt: now
      };
      items[idx] = updated;
      persistFaqs(items);
      return updated;
    }
  }

  // If same shortcut already exists, update it cleanly
  const dupIdx = items.findIndex((f) => f.shortcut === shortcut);
  if (dupIdx >= 0) {
    const updated: AdminMessagingFaq = {
      ...items[dupIdx]!,
      shortcut,
      title: input.title.trim(),
      body: input.body.trim(),
      category,
      updatedAt: now
    };
    items[dupIdx] = updated;
    persistFaqs(items);
    return updated;
  }

  const created: AdminMessagingFaq = {
    id: crypto.randomUUID(),
    shortcut,
    title: input.title.trim(),
    body: input.body.trim(),
    category,
    updatedAt: now
  };
  items.unshift(created);
  persistFaqs(items);
  return created;
}

export function deleteAdminMessagingFaq(id: string): boolean {
  const items = listAdminMessagingFaqs();
  const next = items.filter((f) => f.id !== id);
  if (next.length === items.length) return false;
  persistFaqs(next);
  return true;
}
