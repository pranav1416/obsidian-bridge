// scripts/init-collection.js
// Run once to create the obsidian_notes collection in Qdrant.
// Safe to re-run — skips if collection already exists.

const QDRANT_URL = `http://localhost:${process.env.QDRANT_PORT ?? 47823}`;
const COLLECTION = 'obsidian_notes';

async function main() {
  // Check if collection exists
  const checkRes = await fetch(`${QDRANT_URL}/collections/${COLLECTION}`);
  if (checkRes.ok) {
    console.log(`Collection '${COLLECTION}' already exists. Nothing to do.`);
    return;
  }

  // Create collection with 384-dim cosine vectors
  const createRes = await fetch(`${QDRANT_URL}/collections/${COLLECTION}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      vectors: {
        size: 384,
        distance: 'Cosine',
      },
    }),
  });

  if (!createRes.ok) {
    const body = await createRes.text();
    throw new Error(`Failed to create collection: ${createRes.status} ${body}`);
  }

  console.log(`Collection '${COLLECTION}' created successfully.`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
