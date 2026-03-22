# obsidian-bridge

Connect your Obsidian vault to AI assistants — Claude, ChatGPT, or any MCP-compatible client — with semantic search, remote access via Tailscale, and automatic indexing as you write.

## Quickstart

```bash
npx obsidian-bridge init
```

This installs everything: clones the repo, sets up config, starts all services with pm2. Requires Node.js 20.6+, Docker, and pm2 (`npm install -g pm2`).

For detailed setup, manual install steps, and ChatGPT integration, see the sections below.

---

## What it does

- **Semantic search** across your vault using sentence embeddings (all-MiniLM-L6-v2 + Qdrant)
- **MCP server** (HTTP transport) for Claude Code and other MCP clients
- **REST API** for ChatGPT Custom GPTs and any HTTP client
- **File watcher** that automatically re-indexes notes when they change
- **Tailscale-ready** — access your vault from any device, anywhere

## Architecture

```
Obsidian Vault (Markdown files)
        │
        ▼
  File Watcher (chokidar)
        │  detects changes
        ▼
  Embedding Service (FastAPI)   ◄──── all-MiniLM-L6-v2
        │  384-dim vectors
        ▼
  Qdrant (Docker)               ◄──── cosine similarity search
        │
        ▼
  MCP + REST Server (Express)
        │
   ┌────┴────┐
   ▼         ▼
 Claude    ChatGPT
 (MCP)    (Custom GPT)
```

**Ports**

| Service          | Port  | Accessible from     |
|------------------|-------|---------------------|
| MCP + REST API   | 47821 | Tailscale / network |
| Embedding service| 47822 | localhost only      |
| Qdrant           | 47823 | localhost only      |

## Prerequisites

| Requirement | macOS | WSL2 (Windows) |
|-------------|-------|----------------|
| Node.js 20+ | `brew install node` | `nvm install 20` |
| Python 3.11+ | built-in / `brew install python` | `sudo apt install python3` |
| Docker | [Docker Desktop](https://www.docker.com/products/docker-desktop/) | [Docker Desktop](https://www.docker.com/products/docker-desktop/) |
| pm2 | `npm install -g pm2` | `npm install -g pm2` |
| Tailscale (optional, for remote access) | [tailscale.com](https://tailscale.com) | [tailscale.com](https://tailscale.com) |

## Manual Setup

### 1. Clone and configure

```bash
git clone https://github.com/YOUR_USERNAME/obsidian-bridge.git
cd obsidian-bridge
cp .env.example .env
```

Edit `.env`:

```bash
# macOS
VAULT_PATH=/Users/yourname/path/to/obsidian-vault
USE_POLLING=false

# WSL2 (Windows)
VAULT_PATH=/mnt/c/Users/YourName/path/to/obsidian-vault
USE_POLLING=true

# Generate a secure API key
MCP_API_KEY=$(openssl rand -hex 32)
```

### 2. Start Qdrant

```bash
docker compose up -d
```

### 3. Set up the embedding service

```bash
cd services/embedding
python3 -m venv .venv

# macOS / Linux / WSL2
source .venv/bin/activate

pip install -r requirements.txt
cd ../..
```

### 4. Initialize the Qdrant collection

```bash
cd services/watcher
npm install
node ../../scripts/init-collection.js
cd ../..
```

### 5. Install MCP server dependencies

```bash
cd services/mcp
npm install
cd ../..
```

### 6. Persist environment variables

The API key needs to be available to pm2 at startup.

**macOS / Linux / WSL2:**
```bash
echo "export VAULT_PATH=$(grep VAULT_PATH .env | cut -d= -f2)" >> ~/.profile
echo "export MCP_API_KEY=$(grep MCP_API_KEY .env | cut -d= -f2)" >> ~/.profile
echo "export USE_POLLING=$(grep USE_POLLING .env | cut -d= -f2)" >> ~/.profile
source ~/.profile
```

**WSL2 only** — persist across WSL restarts:
```bash
grep -q 'MCP_API_KEY' /etc/environment || \
  echo "MCP_API_KEY=$(grep MCP_API_KEY .env | cut -d= -f2)" | sudo tee -a /etc/environment
```

### 7. Start services with pm2

```bash
# From the project root
pm2 start ecosystem.config.cjs
pm2 save
```

**Set up pm2 to start on boot:**
```bash
pm2 startup
# Copy and run the sudo command it prints
pm2 save
```

### 8. Verify everything is running

```bash
pm2 status

# Test the embedding service
curl http://localhost:47822/health

# Test the MCP/REST server
curl -X POST http://localhost:47821/api/list_notes \
  -H "Authorization: Bearer $MCP_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{}'
```

---

## Connecting Claude Code

```bash
claude mcp add obsidian --transport http http://localhost:47821/mcp
```

Test it: open Claude Code and ask _"search my notes for X"_.

---

## Connecting ChatGPT (Custom GPT)

### Remote access with Tailscale Serve (required for ChatGPT)

ChatGPT requires HTTPS. Tailscale Serve provides this automatically using your tailnet certificate.

**macOS:**
```bash
tailscale serve --bg https / http://localhost:47821
tailscale serve status   # note the https://... URL
```

**Windows (PowerShell):**
```powershell
tailscale serve --bg https / http://localhost:47821
tailscale serve status
```

### Create the Custom GPT

1. Go to [ChatGPT](https://chatgpt.com) → **Explore GPTs** → **Create**
2. In **Configure**, paste your instructions (see `docs/chatgpt-instructions.md`)
3. Click **Create new action** and paste this schema — replace `YOUR_TAILSCALE_URL` with the URL from `tailscale serve status`:

<details>
<summary>OpenAPI Schema (click to expand)</summary>

```json
{
  "openapi": "3.1.0",
  "info": { "title": "Obsidian Knowledge Base", "version": "1.0.0" },
  "servers": [{ "url": "https://YOUR_TAILSCALE_URL" }],
  "paths": {
    "/api/search_notes": {
      "post": {
        "operationId": "searchNotes",
        "summary": "Semantic search across all notes",
        "requestBody": {
          "required": true,
          "content": { "application/json": { "schema": {
            "type": "object", "required": ["query"],
            "properties": {
              "query": { "type": "string" },
              "top_k": { "type": "integer", "default": 5 }
            }
          }}}
        },
        "responses": { "200": { "description": "Search results" } }
      }
    },
    "/api/read_note": {
      "post": {
        "operationId": "readNote",
        "summary": "Read a note by path",
        "requestBody": {
          "required": true,
          "content": { "application/json": { "schema": {
            "type": "object", "required": ["path"],
            "properties": { "path": { "type": "string" } }
          }}}
        },
        "responses": { "200": { "description": "Note content" } }
      }
    },
    "/api/create_note": {
      "post": {
        "operationId": "createNote",
        "summary": "Create a new note",
        "requestBody": {
          "required": true,
          "content": { "application/json": { "schema": {
            "type": "object", "required": ["path", "content"],
            "properties": {
              "path": { "type": "string" },
              "content": { "type": "string" }
            }
          }}}
        },
        "responses": { "200": { "description": "Created" } }
      }
    },
    "/api/update_note": {
      "post": {
        "operationId": "updateNote",
        "summary": "Update an existing note",
        "requestBody": {
          "required": true,
          "content": { "application/json": { "schema": {
            "type": "object", "required": ["path", "content"],
            "properties": {
              "path": { "type": "string" },
              "content": { "type": "string" },
              "mode": { "type": "string", "enum": ["overwrite", "append"], "default": "overwrite" }
            }
          }}}
        },
        "responses": { "200": { "description": "Updated" } }
      }
    },
    "/api/list_notes": {
      "post": {
        "operationId": "listNotes",
        "summary": "List notes, optionally filtered by folder",
        "requestBody": {
          "content": { "application/json": { "schema": {
            "type": "object",
            "properties": { "folder": { "type": "string" } }
          }}}
        },
        "responses": { "200": { "description": "List of note paths" } }
      }
    }
  }
}
```
</details>

4. **Authentication:** API Key → enter your `MCP_API_KEY` → select **Bearer**
5. Set access to **Only me**
6. Save and test

---

## WSL2-specific: Tailscale port forwarding

If you're using Tailscale on Windows (not inside WSL), run this PowerShell script as Administrator once — and again after each reboot (the WSL IP changes):

```powershell
# PowerShell (Administrator)
powershell -ExecutionPolicy Bypass -File scripts/setup-portproxy.ps1
```

Or automate it in your WSL startup script — see `scripts/setup-portproxy.ps1` for details.

---

## Running tests

```bash
# Watcher
cd services/watcher && npm test

# MCP server
cd services/mcp && npm test

# Embedding service
cd services/embedding && source .venv/bin/activate && pytest test_server.py -v
```

---

## Project structure

```
obsidian-bridge/
├── docker-compose.yml          # Qdrant
├── ecosystem.config.cjs        # pm2 process definitions
├── .env.example                # Configuration template
├── scripts/
│   ├── init-collection.js      # Creates Qdrant collection (run once)
│   └── setup-portproxy.ps1     # Windows: forward Tailscale → WSL (run as Admin)
└── services/
    ├── embedding/              # FastAPI + sentence-transformers
    │   ├── server.py
    │   └── requirements.txt
    ├── watcher/                # chokidar file watcher + indexer
    │   └── src/
    │       ├── index.js
    │       ├── chunker.js      # Markdown → chunks with heading context
    │       └── indexer.js      # Embed + upsert to Qdrant
    └── mcp/                    # Express: MCP + REST API
        └── src/
            ├── index.js        # Server entry point
            ├── auth.js         # Bearer token middleware
            ├── rest.js         # REST router for ChatGPT
            ├── embedder.js     # Embedding service client
            ├── qdrant.js       # Qdrant search client
            └── tools/
                ├── notes.js    # create/read/update/list
                └── search.js   # semantic search
```

---

## License

MIT
