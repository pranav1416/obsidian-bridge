# Beginner's Guide: Connecting Obsidian to AI with obsidian-bridge

This guide is written for people who are new to Obsidian, or new to connecting it with AI assistants. No prior technical experience required — every step is explained from scratch.

---

## What is Obsidian?

[Obsidian](https://obsidian.md) is a free note-taking app. Unlike Google Docs or Notion, it stores all your notes as plain text Markdown files on your own computer — you own the data completely.

People use Obsidian as a **personal knowledge base**: a place to capture ideas, meeting notes, research, tasks, journal entries, and anything else worth remembering. Because everything is stored as plain files, your notes will never be locked into a proprietary format or disappear if a service shuts down.

---

## What is obsidian-bridge?

obsidian-bridge connects your Obsidian vault to AI assistants — Claude and ChatGPT — so you can have conversations about your own notes.

Instead of copying and pasting notes into a chat window, the bridge lets AI **search your entire vault semantically** (by meaning, not just keywords), read specific notes, and even create or update notes on your behalf.

---

## Why would I want this?

Here are real things you can do once the bridge is running:

### Ask questions across your whole vault
> *"What do I know about intermittent fasting?"*
> *"Summarize everything I've written about my trip to Japan."*
> *"Do I have any notes on negotiation tactics?"*

The AI searches your notes by meaning and surfaces the most relevant ones — even if you don't remember the exact words you used.

### Use AI as a writing partner for your notes
> *"I just had a meeting about the Q3 budget. Create a note summarizing these points: …"*
> *"Add a section to my project plan about the risks we discussed today."*

Instead of switching between your notes and a chat window, the AI writes directly into your vault.

### Build a second brain you can talk to
Your notes become a knowledge base that AI can query, connect, and reason about. The more you write in Obsidian, the more useful this becomes. Over time, the AI can surface connections between ideas you wrote months apart.

### Access your vault from anywhere
With Tailscale, you can ask ChatGPT questions about your notes from your phone, even when you're away from your computer.

---

## How it works (simple version)

When you save a note in Obsidian, obsidian-bridge notices the change and converts it into a mathematical representation called an **embedding** — think of it as a fingerprint that captures the meaning of the text.

These fingerprints are stored in a fast search database called Qdrant. When you ask an AI a question, it converts your question into the same kind of fingerprint and finds the notes with the closest meaning — this is **semantic search**.

The AI then reads those notes and answers your question based on your actual content.

```
You write a note in Obsidian
        ↓
Bridge detects the change automatically
        ↓
Converts note into a "meaning fingerprint"
        ↓
Stores it in the search database
        ↓
You ask Claude or ChatGPT a question
        ↓
Bridge finds the most relevant notes
        ↓
AI answers using your own notes
```

---

## Before you start

You'll need to install a few things. This is a one-time setup.

### 1. Install Obsidian

Download it free from [obsidian.md](https://obsidian.md). When you first open it, it will ask you to create a **vault** — that's just a folder where your notes will live. Pick a location you'll remember, like `~/Documents/my-notes` or `C:\Users\YourName\Notes`.

### 2. Install Docker Desktop

Docker runs a small database in the background (Qdrant) that stores the search index for your notes. You don't need to understand Docker — just install it and make sure it's running.

- Download from [docker.com/products/docker-desktop](https://www.docker.com/products/docker-desktop/)
- Open Docker Desktop and leave it running in the background

### 3. Install Node.js (version 20.6 or newer)

Node.js runs the bridge software.

**macOS:**
```bash
brew install node
```

**Windows (WSL2):**
```bash
nvm install 20
```

**Check it's installed:**
```bash
node --version   # should print v20.6.0 or higher
```

If you don't have `nvm` on Windows, install it from [github.com/nvm-sh/nvm](https://github.com/nvm-sh/nvm).

### 4. Install pm2

pm2 keeps the bridge services running in the background and restarts them automatically if they crash.

```bash
npm install -g pm2
```

### 5. Install Python 3.11+

Python runs the part that converts your notes into meaning fingerprints.

**macOS:** Python is usually already installed. Check with `python3 --version`.

**Windows (WSL2):**
```bash
sudo apt install python3 python3-venv
```

---

## Installing obsidian-bridge

Once you have the prerequisites, run this single command:

```bash
npx obsidian-bridge init
```

It will ask you two questions:
1. **Where do you want to install it?** — press Enter to accept the default (`~/obsidian-bridge`), or type a different path.
2. **Where is your Obsidian vault?** — paste the full path to your vault folder (e.g. `/Users/yourname/Documents/my-notes` on macOS, or `/mnt/c/Users/YourName/Notes` on Windows/WSL2).

After that, it does everything automatically:
- Downloads and installs the bridge
- Generates a secure API key for you
- Starts Docker and the search database
- Indexes your existing notes
- Starts all services in the background

The whole process takes 2–5 minutes depending on how many notes you have.

---

## Connecting Claude (Claude Code)

If you use Claude Code in your terminal, run:

```bash
claude mcp add obsidian --transport http http://localhost:47821/mcp
```

That's it. Now when you open Claude Code, it has access to your vault. Try:

> *"Search my notes for anything about productivity."*

---

## Connecting ChatGPT

ChatGPT requires HTTPS, so you'll need Tailscale for remote access. If you only want to use ChatGPT from the same computer, this still applies — Tailscale provides the HTTPS certificate.

### Step 1: Install Tailscale

Download from [tailscale.com](https://tailscale.com) and sign in with a free account. Tailscale gives your devices a private, secure network address.

### Step 2: Expose the bridge over HTTPS

**macOS/Linux/WSL2:**
```bash
tailscale serve --bg https / http://localhost:47821
tailscale serve status
```

Note the `https://...` URL it prints — you'll need it in the next step.

### Step 3: Create a Custom GPT

1. Go to [chatgpt.com](https://chatgpt.com) → **Explore GPTs** → **Create**
2. In **Configure**, give it a name like "My Notes Assistant"
3. In the instructions box, you can write something like:

   > *You are a personal knowledge base assistant connected to my Obsidian vault. Use the available tools to search, read, and create notes. Always search before answering questions that might be in my notes.*

4. Click **Create new action** and paste the OpenAPI schema from the README (the full JSON block under "Connecting ChatGPT")
5. Replace `YOUR_TAILSCALE_URL` with the URL from Step 2
6. Under **Authentication**, choose **API Key** → paste your `MCP_API_KEY` → select **Bearer**
7. Set access to **Only me**
8. Save and test it

Your `MCP_API_KEY` was printed at the end of `npx obsidian-bridge init`. You can also find it in the `.env` file inside your obsidian-bridge installation folder.

---

## Checking that everything is running

```bash
obsidian-bridge status
```

This prints a table showing whether each service is healthy:

```
Service         Status    Port
──────────────────────────────
embedding-svc   ✓ online  47822
qdrant          ✓ online  47823
mcp-server      ✓ online  47821
watcher         ✓ online  –
```

If something shows ✗, see the troubleshooting section below.

---

## Day-to-day usage

Once set up, you don't need to do anything. The bridge runs in the background and automatically re-indexes notes whenever you save changes in Obsidian.

If you restart your computer, run:
```bash
pm2 resurrect
```

Or, to have it start automatically on boot, run this once:
```bash
pm2 startup
# copy and run the command it prints (it will start with "sudo")
pm2 save
```

---

## Example conversations to try

Once Claude or ChatGPT is connected, try these to get a feel for it:

**Finding things:**
- *"Do I have any notes about sleep or sleep hygiene?"*
- *"What have I written about [person's name]?"*
- *"Find my notes from last month about the marketing project."*

**Creating notes:**
- *"Create a note about today's meeting. We discussed X, Y, and Z. Action items are A and B."*
- *"Add a task to my daily note: review the Q3 report by Friday."*

**Summarizing:**
- *"Summarize everything I know about [topic]."*
- *"What are the open questions I've written about in my Projects folder?"*

**Connecting ideas:**
- *"Are there any connections between my notes on habit formation and my notes on productivity systems?"*

---

## Troubleshooting

**"Docker is not running"**
Open Docker Desktop and wait for it to fully start (the whale icon in your menu bar/taskbar should stop animating).

**"Qdrant did not become ready"**
```bash
docker compose logs qdrant
```
Usually means Docker Desktop isn't fully started, or port 47823 is already in use.

**Services show ✗ in `obsidian-bridge status`**
```bash
pm2 logs          # see all logs
pm2 restart all   # restart everything
```

**Notes aren't being indexed (WSL2)**
Make sure `USE_POLLING=true` is in your `.env` file. WSL2 can't detect file changes on Windows drives in real time, so polling is needed. The installer sets this automatically, but double-check if indexing seems slow or broken.

**"Unauthorized" error in ChatGPT**
Your `MCP_API_KEY` may have changed or wasn't saved correctly in the Custom GPT. Find the current key in `~/.profile` (search for `MCP_API_KEY`) and update it in the Custom GPT action settings.

**Bridge stopped working after a reboot**
Run `pm2 resurrect` or set up autostart with `pm2 startup` (see Day-to-day usage above).

---

## Tips for getting the most out of it

**Write more, get more.** Semantic search works better the more context your notes have. A note that's three sentences long is harder to surface than one with a full paragraph of context.

**Use folders consistently.** The AI can list and browse notes by folder. A consistent structure (e.g. `Projects/`, `Notes/`, `Daily/`) makes it easier to ask questions like *"what's in my Projects folder?"*

**Ask it to save things.** At the end of a useful conversation with Claude or ChatGPT, ask it to save a summary to your vault. Over time this builds up a record of your decisions, research, and ideas — all searchable.

**Search before creating.** Ask the AI to search before writing a new note. This avoids duplicates and often surfaces related notes you'd forgotten about.
