# services/embedding/server.py
# Embedding service: loads all-MiniLM-L6-v2 once, serves POST /embed requests.
# Runs on localhost:47822 — internal only, never exposed externally.

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from sentence_transformers import SentenceTransformer
import logging
import os

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="Obsidian Embedding Service")

# Load model at module import time — stays resident in memory.
logger.info("Loading embedding model...")
model = SentenceTransformer("all-MiniLM-L6-v2")
logger.info("Model loaded. Ready to serve.")


class EmbedRequest(BaseModel):
    texts: list[str]


class EmbedResponse(BaseModel):
    embeddings: list[list[float]]
    model: str = "all-MiniLM-L6-v2"
    dimensions: int = 384


@app.get("/health")
def health():
    return {"status": "ok", "model": "all-MiniLM-L6-v2"}


@app.post("/embed", response_model=EmbedResponse)
def embed(request: EmbedRequest):
    if not request.texts:
        raise HTTPException(status_code=400, detail="texts must not be empty")
    if len(request.texts) > 100:
        raise HTTPException(status_code=400, detail="max 100 texts per request")

    vectors = model.encode(request.texts, show_progress_bar=False).tolist()
    return EmbedResponse(embeddings=vectors, dimensions=len(vectors[0]))


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv('EMBEDDING_PORT', '47822'))
    uvicorn.run(app, host="127.0.0.1", port=port)
