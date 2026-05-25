module.exports = {
  apps: [
    {
      name: 'chikie-server',
      script: 'dist/index.js',
      cwd: __dirname,
      interpreter: 'node',
      env: {
        NODE_ENV: 'production',
      },
      // Restart on crash, max 5 times within 10 minutes
      max_restarts: 5,
      min_uptime: '10s',
      // Log files
      out_file: './logs/out.log',
      error_file: './logs/error.log',
      merge_logs: true,
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
    },
  ],
};
