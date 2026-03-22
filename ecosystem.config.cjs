// ecosystem.config.cjs
// CommonJS wrapper for pm2 (which does not support ESM ecosystem files).
// This file mirrors ecosystem.config.js exactly but uses module.exports.
// pm2 start ecosystem.config.cjs

module.exports = {
  apps: [
    {
      name: 'embedding-svc',
      cwd: '/home/axel/obsidian/services/embedding',
      script: '/home/axel/obsidian/services/embedding/.venv/bin/uvicorn',
      args: 'server:app --host 127.0.0.1 --port 47822',
      interpreter: 'none',
      env: { PYTHONUNBUFFERED: '1' },
      restart_delay: 3000,
    },
    {
      name: 'watcher',
      cwd: '/home/axel/obsidian/services/watcher',
      script: 'src/index.js',
      interpreter: 'node',
      restart_delay: 3000,
    },
    {
      name: 'mcp-server',
      cwd: '/home/axel/obsidian/services/mcp',
      script: 'src/index.js',
      interpreter: 'node',
      env: {
        MCP_API_KEY: process.env.MCP_API_KEY,
      },
      restart_delay: 3000,
    },
  ],
};
