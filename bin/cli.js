#!/usr/bin/env node
// bin/cli.js — obsidian-bridge CLI entry point

const command = process.argv[2];

async function main() {
  switch (command) {
    case 'init': {
      const { runInit } = await import('./commands/init.js');
      await runInit();
      break;
    }
    case 'status': {
      const { runStatus } = await import('./commands/status.js');
      await runStatus();
      break;
    }
    default: {
      console.log(`
obsidian-bridge — Connect your Obsidian vault to AI assistants

Usage:
  obsidian-bridge init     Install and configure the bridge
  obsidian-bridge status   Check health of all services
      `.trim());
      if (command) {
        console.error(`\nUnknown command: ${command}`);
        process.exit(1);
      }
    }
  }
}

main().catch(err => {
  console.error(err.message);
  process.exit(1);
});
