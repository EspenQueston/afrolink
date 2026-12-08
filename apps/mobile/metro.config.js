const { getDefaultConfig } = require('expo/metro-config');
const fs = require('fs');
const path = require('path');

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

config.watchFolders = [monorepoRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(monorepoRoot, 'node_modules')
];

/**
 * Deduplicate singleton runtime packages across pnpm's .pnpm store & workspace packages.
 * Without this, Metro on Windows bundles two copies of React (root symlink vs .pnpm store),
 * causing "Cannot read property 'useContext' of null" on Android/iOS production bundles.
 */
function resolveCanonicalPackageDir(pkgName) {
  const pkgJsonPath = require.resolve(`${pkgName}/package.json`, {
    paths: [projectRoot, monorepoRoot]
  });
  return fs.realpathSync(path.dirname(pkgJsonPath));
}

const SINGLETON_PACKAGES = [
  'react',
  'react-native',
  'react-native-safe-area-context',
  'expo-router'
];

const CANONICAL_DIRS = Object.fromEntries(
  SINGLETON_PACKAGES.map((pkg) => [pkg, resolveCanonicalPackageDir(pkg)])
);

const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  for (const pkg of SINGLETON_PACKAGES) {
    if (moduleName === pkg || moduleName.startsWith(`${pkg}/`)) {
      const subPath = moduleName === pkg ? '' : moduleName.slice(pkg.length + 1);
      const target = subPath ? path.join(CANONICAL_DIRS[pkg], subPath) : CANONICAL_DIRS[pkg];
      const nextContext = { ...context, originModulePath: path.join(projectRoot, 'index.js') };
      if (defaultResolveRequest) {
        return defaultResolveRequest(nextContext, target, platform);
      }
      return context.resolveRequest(nextContext, target, platform);
    }
  }
  if (defaultResolveRequest) {
    return defaultResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
