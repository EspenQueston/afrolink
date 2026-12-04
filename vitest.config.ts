import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['packages/**/*.test.ts', 'apps/**/*.test.ts', 'scripts/**/*.test.ts'],
    exclude: ['**/node_modules/**', '**/.next/**', '**/dist/**', 'tests/e2e/**']
  },
  resolve: {
    alias: {
      '@afrolink/config/guangdong': path.resolve(__dirname, 'packages/config/src/guangdong-directory.ts'),
      '@afrolink/config/countries': path.resolve(__dirname, 'packages/config/src/countries.ts'),
      '@afrolink/config/media': path.resolve(__dirname, 'packages/config/src/media.ts'),
      '@afrolink/config/tokens': path.resolve(__dirname, 'packages/config/src/tokens.ts'),
      '@afrolink/config/env': path.resolve(__dirname, 'packages/config/src/env.ts'),
      '@afrolink/config': path.resolve(__dirname, 'packages/config/src'),
      '@afrolink/utils': path.resolve(__dirname, 'packages/utils/src'),
      '@afrolink/i18n': path.resolve(__dirname, 'packages/i18n/src'),
      '@afrolink/schemas': path.resolve(__dirname, 'packages/schemas/src'),
      '@afrolink/domain': path.resolve(__dirname, 'packages/domain/src'),
      '@afrolink/observability': path.resolve(__dirname, 'packages/observability/src'),
      '@afrolink/auth': path.resolve(__dirname, 'packages/auth/src'),
      '@afrolink/api-client': path.resolve(__dirname, 'packages/api-client/src'),
      '@afrolink/database': path.resolve(__dirname, 'packages/database/src')
    }
  }
});
