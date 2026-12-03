import type { Config } from 'tailwindcss';
import { brandSlateScale } from '../../packages/config/src/tokens';

const config: Config = {
  darkMode: 'class',
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    '../../packages/ui-web/src/**/*.{ts,tsx}'
  ],
  theme: {
    extend: {
      colors: {
        // Brand identity: every slate-* utility uses the warm green-grey scale (see tokens.ts).
        slate: brandSlateScale,
        brand: {
          emerald: '#064E3B',
          gold: '#F59E0B',
          ink: '#0B1F17',
          sand: '#F3F5EE',
          line: '#E2E7DC',
          alert: '#B91C1C'
        }
      }
    }
  },
  plugins: []
};

export default config;
