import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

const repoRoot = path.resolve(__dirname, '../..');
const shimsDir = path.resolve(__dirname, 'helpers/shims');
const webNodeModules = path.resolve(repoRoot, 'apps/web/node_modules');
const rootNodeModules = path.resolve(repoRoot, 'node_modules');
const resolveWebPkg = (pkg: string) =>
  fs.existsSync(path.join(webNodeModules, pkg))
    ? path.join(webNodeModules, pkg)
    : path.join(rootNodeModules, pkg);

function appAtAliasPlugin() {
  const tryExtensions = ['', '.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx'];
  return {
    name: 'afrolink-e2e-app-at-alias',
    enforce: 'pre' as const,
    resolveId(source: string, importer?: string) {
      if (!source.startsWith('@/') || !importer) {
        return null;
      }
      const normalizedImporter = importer.replace(/\\/g, '/');
      let appRoot: string | null = null;
      if (normalizedImporter.includes('/apps/web/')) {
        appRoot = path.join(repoRoot, 'apps/web');
      } else if (normalizedImporter.includes('/apps/admin/')) {
        appRoot = path.join(repoRoot, 'apps/admin');
      }
      if (!appRoot) {
        return null;
      }

      const baseTarget = path.join(appRoot, source.slice(2));
      for (const ext of tryExtensions) {
        const candidate = `${baseTarget}${ext}`;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return candidate;
        }
      }
      return null;
    }
  };
}

function cssStubPlugin() {
  const prefix = '\0e2e-css-stub:';
  return {
    name: 'afrolink-e2e-css-stub',
    enforce: 'pre' as const,
    resolveId(source: string) {
      const cleanSource = source.split('?')[0] ?? source;
      if (
        cleanSource.endsWith('.css') ||
        cleanSource.endsWith('.scss') ||
        cleanSource.endsWith('.sass')
      ) {
        return `${prefix}${source}`;
      }
      return null;
    },
    load(id: string) {
      if (id.startsWith(prefix)) {
        return 'export default {};';
      }
      return null;
    }
  };
}

function nextFontStubPlugin() {
  const prefix = '\0e2e-next-font-stub:';
  return {
    name: 'afrolink-e2e-next-font-stub',
    enforce: 'pre' as const,
    resolveId(source: string) {
      if (source.startsWith('next/font/')) {
        return `${prefix}${source}`;
      }
      return null;
    },
    load(id: string) {
      if (id.startsWith(prefix)) {
        return `
const createFontLoader = (name) => () => ({
  className: 'font-' + String(name).toLowerCase(),
  variable: '--font-' + String(name).toLowerCase(),
  style: { fontFamily: String(name) }
});
export const Inter = createFontLoader('Inter');
export const Plus_Jakarta_Sans = createFontLoader('Plus_Jakarta_Sans');
export const DM_Sans = createFontLoader('DM_Sans');
export const Roboto = createFontLoader('Roboto');
export const Open_Sans = createFontLoader('Open_Sans');
export const Poppins = createFontLoader('Poppins');
export const Montserrat = createFontLoader('Montserrat');
export const Lato = createFontLoader('Lato');
export const Source_Sans_3 = createFontLoader('Source_Sans_3');
export const JetBrains_Mono = createFontLoader('JetBrains_Mono');
export const Fira_Code = createFontLoader('Fira_Code');
export const Noto_Sans = createFontLoader('Noto_Sans');
export const Noto_Sans_SC = createFontLoader('Noto_Sans_SC');
export const Manrope = createFontLoader('Manrope');
export const Work_Sans = createFontLoader('Work_Sans');
export const Geist = createFontLoader('Geist');
export const Geist_Mono = createFontLoader('Geist_Mono');
export default createFontLoader('local');
`;
      }
      return null;
    }
  };
}

export default defineConfig({
  root: repoRoot,
  plugins: [appAtAliasPlugin(), cssStubPlugin(), nextFontStubPlugin()],
  esbuild: {
    jsx: 'automatic'
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/e2e/**/*.e2e.test.ts'],
    exclude: ['**/node_modules/**', '**/.next/**', '**/dist/**'],
    setupFiles: ['tests/e2e/helpers/setup.ts'],
    testTimeout: 30000,
    hookTimeout: 30000
  },
  resolve: {
    alias: [
      // Next.js shims (must precede generic 'next' alias)
      { find: /^next\/headers$/, replacement: path.join(shimsDir, 'next-headers.ts') },
      { find: /^next\/navigation$/, replacement: path.join(shimsDir, 'next-navigation.ts') },
      { find: /^next\/link$/, replacement: path.join(shimsDir, 'next-link.tsx') },
      { find: /^next\/image$/, replacement: path.join(shimsDir, 'next-image.tsx') },
      { find: /^next\/server$/, replacement: resolveWebPkg('next/server.js') },
      { find: /^next$/, replacement: resolveWebPkg('next') },

      // Single React 19 instance resolved from apps/web/node_modules (or hoisted root)
      { find: /^react\/jsx-runtime$/, replacement: resolveWebPkg('react/jsx-runtime.js') },
      { find: /^react\/jsx-dev-runtime$/, replacement: resolveWebPkg('react/jsx-dev-runtime.js') },
      { find: /^react-dom\/static$/, replacement: resolveWebPkg('react-dom/static.js') },
      { find: /^react-dom\/server$/, replacement: resolveWebPkg('react-dom/server.js') },
      { find: /^react-dom\/client$/, replacement: resolveWebPkg('react-dom/client.js') },
      { find: /^react-dom$/, replacement: resolveWebPkg('react-dom') },
      { find: /^react$/, replacement: resolveWebPkg('react') },

      // Workspace packages (all 11 @afrolink/* packages)
      { find: '@afrolink/config/guangdong', replacement: path.resolve(repoRoot, 'packages/config/src/guangdong-directory.ts') },
      { find: '@afrolink/config/countries', replacement: path.resolve(repoRoot, 'packages/config/src/countries.ts') },
      { find: '@afrolink/config/media', replacement: path.resolve(repoRoot, 'packages/config/src/media.ts') },
      { find: '@afrolink/config/tokens', replacement: path.resolve(repoRoot, 'packages/config/src/tokens.ts') },
      { find: '@afrolink/config/env', replacement: path.resolve(repoRoot, 'packages/config/src/env.ts') },
      { find: '@afrolink/config', replacement: path.resolve(repoRoot, 'packages/config/src') },
      { find: '@afrolink/utils', replacement: path.resolve(repoRoot, 'packages/utils/src') },
      { find: '@afrolink/i18n', replacement: path.resolve(repoRoot, 'packages/i18n/src') },
      { find: '@afrolink/schemas', replacement: path.resolve(repoRoot, 'packages/schemas/src') },
      { find: '@afrolink/domain', replacement: path.resolve(repoRoot, 'packages/domain/src') },
      { find: '@afrolink/observability', replacement: path.resolve(repoRoot, 'packages/observability/src') },
      { find: '@afrolink/auth', replacement: path.resolve(repoRoot, 'packages/auth/src') },
      { find: '@afrolink/api-client', replacement: path.resolve(repoRoot, 'packages/api-client/src') },
      { find: '@afrolink/database/schema', replacement: path.resolve(repoRoot, 'packages/database/src/schema.ts') },
      { find: '@afrolink/database', replacement: path.resolve(repoRoot, 'packages/database/src') },
      { find: '@afrolink/ui-web', replacement: path.resolve(repoRoot, 'packages/ui-web/src') },
      { find: '@afrolink/ui-mobile', replacement: path.resolve(repoRoot, 'packages/ui-mobile/src') }
    ]
  }
});
