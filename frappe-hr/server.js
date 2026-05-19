import dotenv from "dotenv";
dotenv.config();

import express  from "express";
import fs       from "fs";
import path     from "path";
import { fileURLToPath } from "url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);

const config = {
  apiBaseUrl: process.env.API_BASE_URL || "https://hrms-tachyon-sol.nvi.frappe.cloud",
  timeout:    30000,
};

// ── Load tools once at startup ─────────────────────────────────────────────

const tools = [];
const toolsDir = path.join(__dirname, "tools");

if (fs.existsSync(toolsDir)) {
  for (const file of fs.readdirSync(toolsDir)) {
    if (file.endsWith(".js")) {
      const mod = await import(`./tools/${file}`);
      tools.push(mod.default);
      console.log(`✅ Loaded tool: ${mod.default.name}`);
    }
  }
} else {
  console.warn("⚠️ 'tools' directory not found.");
}

// ── Factory: create a fresh McpServer per request ─────────────────────────
//
// WHY: McpServer cannot be reused across HTTP connections.
// Calling .connect() twice on the same instance throws "already connected"
// and crashes the server. A fresh instance per request costs < 1ms.

function createMcpServer() {
  const server = new McpServer({
    name:    "frappe-employee-mcp",
    version: "1.0.0",
  });

  for (const tool of tools) {
    server.tool(
      tool.name,
      tool.description,
      tool.inputSchema,   // flat zod shape — McpServer handles z.object() wrapping
      async (args) => {
        try {
          return await tool.handler(args, config);
        } catch (err) {
          const status  = err.response?.status;
          const message = err.response?.data?.exception
                       || err.response?.data?.message
                       || err.message;

          const errorText =
            status === 404 ? `Not found: ${message}`         :
            status === 403 ? `Permission denied: ${message}` :
            status === 400 ? `Bad request: ${message}`       :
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

// ── Express ────────────────────────────────────────────────────────────────

const app = express();
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({
    status: "healthy",
    server: "frappe-employee-mcp",
    tools:  tools.map(t => t.name),
  });
});

// Each POST /mcp gets its own fresh server + transport pair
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

// ── Start ──────────────────────────────────────────────────────────────────

const PORT = process.env.MCP_PORT || 3005;

app.listen(PORT, () => {
  console.log(`\n🚀 Frappe Employee MCP Server running on http://localhost:${PORT}`);
  console.log(`   Postman → HTTP → http://localhost:${PORT}/mcp`);
  console.log(`   Health  → GET  → http://localhost:${PORT}/health\n`);
});