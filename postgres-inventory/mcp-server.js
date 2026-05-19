import dotenv from "dotenv";
dotenv.config();

import express    from "express";
import fs         from "fs";
import path       from "path";
import { fileURLToPath } from "url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);

// ── Config passed to every tool handler ───────────────────────────────────

const config = {
  apiBaseUrl: process.env.API_BASE_URL || `http://localhost:${process.env.API_PORT || 4001}`,
  timeout:    30000,
};

// ── Load tools from /tools directory ─────────────────────────────────────

const tools = [];

for (const file of fs.readdirSync(path.join(__dirname, "tools"))) {
  if (file.endsWith(".js")) {
    const mod = await import(`./tools/${file}`);
    tools.push(mod.default);
    console.log(`✅ Loaded tool: ${mod.default.name}`);
  }
}

// ── MCP server factory ────────────────────────────────────────────────────

function createMcpServer() {
  const server = new McpServer({
    name:    "postgres-inventory-mcp",
    version: "1.0.0",
  });

  for (const tool of tools) {
    server.tool(
      tool.name,
      tool.description,
      tool.inputSchema,
      async (args) => {
        try {
          return await tool.handler(args, config);
        } catch (err) {
          const status  = err.response?.status;
          const message = err.response?.data?.error || err.message;

          const errorText =
            status === 404 ? `Not found: ${message}` :
            status === 409 ? `Conflict: ${message}` :
            status === 400 ? `Bad request: ${message}` :
            `Error: ${message}`;

          return {
            content: [{ type: "text", text: errorText }],
            isError: true,
          };
        }
      }
    );
  }

  return server;
}

// ── Express ───────────────────────────────────────────────────────────────

const app = express();
app.use(express.json());

// Health — also pings the API server
app.get("/health", async (_req, res) => {
  try {
    const { default: axios } = await import("axios");
    const apiHealth = await axios.get(`${config.apiBaseUrl}/health`, { timeout: 3000 });
    res.json({
      status:   "healthy",
      server:   "postgres-inventory-mcp",
      tools:    tools.map(t => t.name),
      database: apiHealth.data.database,
    });
  } catch {
    res.status(503).json({
      status:  "degraded",
      message: `API server not reachable at ${config.apiBaseUrl}`,
    });
  }
});

// MCP endpoint
app.post("/mcp", async (req, res) => {
  const server    = createMcpServer();
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error("MCP error:", err.message);
    if (!res.headersSent) res.status(500).json({ error: err.message });
  } finally {
    await server.close().catch(() => {});
  }
});

// ── Start ─────────────────────────────────────────────────────────────────

const PORT = process.env.MCP_PORT || 3005;

app.listen(PORT, () => {
  console.log(`\n🚀 Inventory MCP Server ready on http://localhost:${PORT}`);
  console.log(`   Postman → HTTP → http://localhost:${PORT}/mcp`);
  console.log(`   Health  → http://localhost:${PORT}/health\n`);
});