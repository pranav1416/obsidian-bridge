// ecosystem.config.cjs
// pm2 process definitions. Uses __dirname-relative paths — works from any clone location.
// Run: pm2 start ecosystem.config.cjs

const path = require('path');

module.exports = {
  apps: [
    {
      name: 'embedding-svc',
      cwd: path.join(__dirname, 'services', 'embedding'),
      script: path.join(__dirname, 'services', 'embedding', '.venv', 'bin', 'uvicorn'),
      args: `server:app --host 127.0.0.1 --port ${process.env.EMBEDDING_PORT ?? 47822}`,
      interpreter: 'none',
      env: {
        PYTHONUNBUFFERED: '1',
        EMBEDDING_PORT: process.env.EMBEDDING_PORT ?? 47822,
      },
      restart_delay: 3000,
    },
    {
      name: 'watcher',
      cwd: path.join(__dirname, 'services', 'watcher'),
      script: path.join(__dirname, 'services', 'watcher', 'src', 'index.js'),
      interpreter: 'node',
      env: {
        VAULT_PATH: process.env.VAULT_PATH,
        USE_POLLING: process.env.USE_POLLING,
        EMBEDDING_PORT: process.env.EMBEDDING_PORT ?? 47822,
        QDRANT_PORT: process.env.QDRANT_PORT ?? 47823,
      },
      restart_delay: 3000,
    },
    {
      name: 'mcp-server',
      cwd: path.join(__dirname, 'services', 'mcp'),
      script: path.join(__dirname, 'services', 'mcp', 'src', 'index.js'),
      interpreter: 'node',
      env: {
        MCP_API_KEY: process.env.MCP_API_KEY,
        MCP_PORT: process.env.MCP_PORT ?? 47821,
        EMBEDDING_PORT: process.env.EMBEDDING_PORT ?? 47822,
        QDRANT_PORT: process.env.QDRANT_PORT ?? 47823,
      },
      restart_delay: 3000,
    },
  ],
};
