# openclaw-cybertron-memory

OpenClaw plugin for Cybertron Memory - a Graph RAG knowledge base with budget-aware context retrieval.

## Installation

```bash
openclaw plugins install /path/to/openclaw-cybertron-memory
```

Or copy to `~/.openclaw/extensions/cybertron-memory/`

## Configuration

In `~/.openclaw/openclaw.json`:

```json
{
  "plugins": {
    "entries": {
      "cybertron-memory": {
        "enabled": true,
        "baseUrl": "http://192.168.1.161:8000"
      }
    }
  }
}
```

## Tools

| Tool | Description |
|------|-------------|
| `memory_query` | Hybrid search (vector + graph + fulltext) |
| `memory_context` | **Budget-aware context retrieval** - key feature for token management |
| `memory_find_entity` | Find entities by name pattern |
| `memory_neighbors` | Explore entity relationships |
| `memory_path` | Find reasoning chain between entities |
| `memory_deep_query` | Multi-hop reasoning with RLM |
| `memory_ingest` | Add documents to knowledge graph |
| `memory_list_documents` | List ingested documents |

## Key Feature: Budget-Aware Context

The `memory_context` tool lets you request a specific token budget:

```
memory_context entity_name="Megatron2" budget_tokens=500
```

Returns only the most relevant context that fits within 500 tokens, preventing token explosion.

## Backend

Requires Cybertron Memory running at the configured `baseUrl` (default: `http://192.168.1.161:8000`).
