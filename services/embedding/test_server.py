# services/embedding/test_server.py

import pytest
from fastapi.testclient import TestClient
from server import app

client = TestClient(app)


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["model"] == "all-MiniLM-L6-v2"


def test_embed_single_text():
    res = client.post("/embed", json={"texts": ["hello world"]})
    assert res.status_code == 200
    data = res.json()
    assert len(data["embeddings"]) == 1
    assert len(data["embeddings"][0]) == 384
    assert data["dimensions"] == 384
    assert all(isinstance(v, float) for v in data["embeddings"][0])
    assert data["model"] == "all-MiniLM-L6-v2"


def test_embed_multiple_texts():
    res = client.post("/embed", json={"texts": ["first text", "second text", "third text"]})
    assert res.status_code == 200
    data = res.json()
    assert len(data["embeddings"]) == 3
    assert all(len(e) == 384 for e in data["embeddings"])


def test_embed_empty_texts_returns_400():
    res = client.post("/embed", json={"texts": []})
    assert res.status_code == 400


def test_embed_too_many_texts_returns_400():
    res = client.post("/embed", json={"texts": ["text"] * 101})
    assert res.status_code == 400


def test_different_texts_produce_different_embeddings():
    res = client.post("/embed", json={"texts": ["cat", "quantum physics paper"]})
    data = res.json()
    emb1 = data["embeddings"][0]
    emb2 = data["embeddings"][1]
    assert emb1 != emb2
