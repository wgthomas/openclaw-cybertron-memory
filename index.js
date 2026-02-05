/**
 * OpenClaw plugin for Cybertron Memory (Graph RAG knowledge base)
 *
 * Provides budget-aware context retrieval, knowledge search, and graph exploration.
 */

const DEFAULT_BASE_URL = "http://localhost:8000";

/**
 * Make HTTP request to Cybertron Memory API
 */
async function apiCall(baseUrl, endpoint, method = "GET", body = null) {
  const url = `${baseUrl}${endpoint}`;
  const options = {
    method,
    headers: { "Content-Type": "application/json" },
  };
  if (body) {
    options.body = JSON.stringify(body);
  }

  const response = await fetch(url, options);
  if (!response.ok) {
    const error = await response.text();
    throw new Error(`API error (${response.status}): ${error}`);
  }
  return response.json();
}

export default {
  id: "cybertron-memory",
  name: "Cybertron Memory",

  register(api) {
    const getBaseUrl = () => api.config?.baseUrl || DEFAULT_BASE_URL;

    // ===== CORE SEARCH =====

    api.registerTool({
      name: "memory_query",
      description: "Search the Cybertron knowledge graph using hybrid retrieval (vector + graph + full-text). Returns relevant documents and entities.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "The search query" },
          top_k: { type: "integer", description: "Number of results (default: 5)", default: 5 },
          include_entities: { type: "boolean", description: "Include entity info", default: true }
        },
        required: ["query"]
      },
      async execute(execId, params) {
        const result = await apiCall(
          getBaseUrl(),
          "/api/v1/query",
          "POST",
          { query: params.query, top_k: params.top_k || 5, include_entities: params.include_entities !== false }
        );
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      }
    });

    // ===== BUDGET-AWARE CONTEXT (KEY FEATURE) =====

    api.registerTool({
      name: "memory_context",
      description: "Get token-budget-aware context for an entity. Returns the most relevant chunks within the specified token budget. USE THIS to avoid token explosion - request only what you need.",
      parameters: {
        type: "object",
        properties: {
          entity_name: { type: "string", description: "Entity to get context for" },
          budget_tokens: { type: "integer", description: "Max tokens to return (default: 2000)", default: 2000 },
          depth: { type: "integer", description: "Neighbor depth (default: 2)", default: 2 }
        },
        required: ["entity_name"]
      },
      async execute(execId, params) {
        const result = await apiCall(
          getBaseUrl(),
          "/api/v1/graph/expand-context",
          "POST",
          {
            entity_name: params.entity_name,
            budget_tokens: params.budget_tokens || 2000,
            depth: params.depth || 2
          }
        );
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      }
    });

    // ===== GRAPH EXPLORATION =====

    api.registerTool({
      name: "memory_find_entity",
      description: "Find entities in the knowledge graph by name pattern.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Search text for entity name" },
          node_types: { type: "array", items: { type: "string" }, description: "Filter by entity types" },
          limit: { type: "integer", description: "Max results (default: 10)", default: 10 }
        },
        required: ["query"]
      },
      async execute(execId, params) {
        const result = await apiCall(
          getBaseUrl(),
          "/api/v1/graph/find-node",
          "POST",
          { query: params.query, node_types: params.node_types, limit: params.limit || 10 }
        );
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      }
    });

    api.registerTool({
      name: "memory_neighbors",
      description: "Explore relationships around an entity. Returns neighboring entities and relationships.",
      parameters: {
        type: "object",
        properties: {
          entity_name: { type: "string", description: "Entity to explore" },
          depth: { type: "integer", description: "Traversal depth (default: 1)", default: 1 },
          direction: { type: "string", description: "in, out, or both (default: both)", default: "both" }
        },
        required: ["entity_name"]
      },
      async execute(execId, params) {
        const depth = params.depth || 1;
        const direction = params.direction || "both";
        const result = await apiCall(
          getBaseUrl(),
          `/api/v1/graph/neighbors/${encodeURIComponent(params.entity_name)}?depth=${depth}&direction=${direction}`
        );
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      }
    });

    api.registerTool({
      name: "memory_path",
      description: "Find the reasoning chain (shortest path) between two entities.",
      parameters: {
        type: "object",
        properties: {
          source: { type: "string", description: "Source entity name" },
          target: { type: "string", description: "Target entity name" },
          max_hops: { type: "integer", description: "Maximum path length (default: 5)", default: 5 }
        },
        required: ["source", "target"]
      },
      async execute(execId, params) {
        const maxHops = params.max_hops || 5;
        const result = await apiCall(
          getBaseUrl(),
          `/api/v1/graph/path?source=${encodeURIComponent(params.source)}&target=${encodeURIComponent(params.target)}&max_hops=${maxHops}`
        );
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      }
    });

    // ===== DEEP REASONING =====

    api.registerTool({
      name: "memory_deep_query",
      description: "Complex multi-hop reasoning over the knowledge graph using recursive LLM reasoning. Use for questions that require tracing connections across multiple entities.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "The complex question to reason about" },
          entity_hints: { type: "array", items: { type: "string" }, description: "Seed entity names to anchor search" },
          budget_tokens: { type: "integer", description: "Token budget (default: 4000)", default: 4000 }
        },
        required: ["query"]
      },
      async execute(execId, params) {
        const result = await apiCall(
          getBaseUrl(),
          "/api/v1/reasoning/deep-query",
          "POST",
          {
            query: params.query,
            entity_hints: params.entity_hints,
            budget_tokens: params.budget_tokens || 4000
          }
        );
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      }
    });

    // ===== DOCUMENT MANAGEMENT =====

    api.registerTool({
      name: "memory_ingest",
      description: "Ingest a document into the knowledge graph.",
      parameters: {
        type: "object",
        properties: {
          content: { type: "string", description: "Text content to ingest" },
          name: { type: "string", description: "Document name" },
          doc_type: { type: "string", description: "Document type (txt, markdown, etc.)", default: "txt" }
        },
        required: ["content", "name"]
      },
      async execute(execId, params) {
        const result = await apiCall(
          getBaseUrl(),
          "/api/v1/ingest/document",
          "POST",
          { content: params.content, name: params.name, doc_type: params.doc_type || "txt" }
        );
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      }
    });

    api.registerTool({
      name: "memory_list_documents",
      description: "List all ingested documents in the knowledge graph.",
      parameters: {
        type: "object",
        properties: {
          limit: { type: "integer", description: "Max documents to return", default: 20 }
        }
      },
      async execute(execId, params) {
        const result = await apiCall(
          getBaseUrl(),
          `/api/v1/documents?limit=${params.limit || 20}`
        );
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      }
    });

    // Log registration (api.log may not be available in all contexts)
    if (api.log?.info) {
      api.log.info("Cybertron Memory plugin registered with 8 tools");
    } else {
      console.log("[cybertron-memory] Plugin registered with 8 tools");
    }
  }
};
