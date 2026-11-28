import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * ADR 0003: clients (the mobile app and browser code in web/admin) talk only to
 * the AfroLink API (/api/v1, /api/admin). They never call Supabase directly and
 * never import server-only packages, so the backend or its hosting can change
 * without shipping new clients.
 */

const REPO_ROOT = path.resolve(__dirname, '..');
const SKIP_DIRS = new Set(['node_modules', '.next', '.expo', 'dist', 'build', '.turbo']);

const FORBIDDEN: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /from\s+['"]@supabase\//, reason: 'imports a Supabase SDK' },
  { pattern: /require\(\s*['"]@supabase\//, reason: 'requires a Supabase SDK' },
  { pattern: /\.supabase\.co\b/, reason: 'contains a Supabase project URL' },
  { pattern: /from\s+['"]@afrolink\/database['"/]/, reason: 'imports the server-only database package' },
  { pattern: /from\s+['"]@afrolink\/auth['"]/, reason: 'imports the auth package (Supabase client and session signing)' }
];

function listSourceFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listSourceFiles(full));
    } else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name) && !/\.test\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function isClientComponent(source: string): boolean {
  return /^\s*['"]use client['"]/.test(source);
}

function findViolations(files: string[], filter: (source: string) => boolean = () => true): string[] {
  const violations: string[] = [];
  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    if (!filter(source)) continue;
    // Type-only imports are erased at compile time and never reach the client bundle.
    const runtimeSource = source.replace(/import\s+type\s[^;]+;/g, '');
    for (const rule of FORBIDDEN) {
      if (rule.pattern.test(runtimeSource)) {
        violations.push(`${path.relative(REPO_ROOT, file)}: ${rule.reason}`);
      }
    }
  }
  return violations;
}

describe('client/backend boundary (ADR 0003)', () => {
  it('the mobile app reaches the backend only through the AfroLink API', () => {
    const files = [
      ...listSourceFiles(path.join(REPO_ROOT, 'apps/mobile/app')),
      ...listSourceFiles(path.join(REPO_ROOT, 'apps/mobile/src')),
      path.join(REPO_ROOT, 'apps/mobile/app.config.ts')
    ].filter((f) => fs.existsSync(f));
    expect(files.length).toBeGreaterThan(0);
    expect(findViolations(files)).toEqual([]);
  });

  it('shared client UI packages never reach the backend directly', () => {
    const files = [
      ...listSourceFiles(path.join(REPO_ROOT, 'packages/ui-mobile/src')),
      ...listSourceFiles(path.join(REPO_ROOT, 'packages/ui-web/src')),
      ...listSourceFiles(path.join(REPO_ROOT, 'packages/api-client/src'))
    ];
    expect(files.length).toBeGreaterThan(0);
    expect(findViolations(files)).toEqual([]);
  });

  it('web and admin browser code ("use client") never reaches the backend directly', () => {
    const files = [
      ...listSourceFiles(path.join(REPO_ROOT, 'apps/web')),
      ...listSourceFiles(path.join(REPO_ROOT, 'apps/admin'))
    ];
    const clientFiles = files.filter((f) => isClientComponent(fs.readFileSync(f, 'utf8')));
    expect(clientFiles.length).toBeGreaterThan(0);
    expect(findViolations(clientFiles)).toEqual([]);
  });
});
