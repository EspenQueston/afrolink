/**
 * AfroLink — Production PM2 Ecosystem Configuration
 * Runs Web/PWA (:3100) and Admin Panel (:3101) behind Nginx on a VPS.
 *
 * Start:  pm2 start deploy/ecosystem.config.cjs --env production
 * Reload: pm2 reload deploy/ecosystem.config.cjs --env production
 * Save:   pm2 save && pm2 startup
 */
module.exports = {
  apps: [
    {
      name: 'afrolink-web',
      cwd: '/var/www/afrolink/apps/web',
      script: 'node_modules/.bin/next',
      args: 'start -H 127.0.0.1 -p 3100',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '900M',
      env_production: {
        NODE_ENV: 'production',
        PORT: '3100'
      },
      out_file: '/var/log/afrolink/web-out.log',
      error_file: '/var/log/afrolink/web-err.log',
      merge_logs: true,
      time: true
    },
    {
      name: 'afrolink-admin',
      cwd: '/var/www/afrolink/apps/admin',
      script: 'node_modules/.bin/next',
      args: 'start -H 127.0.0.1 -p 3101',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '700M',
      env_production: {
        NODE_ENV: 'production',
        PORT: '3101'
      },
      out_file: '/var/log/afrolink/admin-out.log',
      error_file: '/var/log/afrolink/admin-err.log',
      merge_logs: true,
      time: true
    }
  ]
};
