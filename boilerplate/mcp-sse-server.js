import dotenv from "dotenv";
dotenv.config();

import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);

// ─── Config ────────────────────────────────────────────────────────────────

const config = {
  baseUrl:  process.env.SERVICENOW_BASE_URL,
  username: process.env.SERVICENOW_USERNAME,
  password: process.env.SERVICENOW_PASSWORD,
  timeout:  30000,
};

// ─── Load tools from /tools directory ──────────────────────────────────────

const tools = [];

for (const file of fs.readdirSync(path.join(__dirname, "tools"))) {
  if (file.endsWith(".js")) {
    const mod = await import(`./tools/${file}`);
    tools.push(mod.default);
    console.log(`✅ Loaded tool: ${mod.default.name}`);
  }
}

// ─── MCP server factory (one fresh instance per request) ───────────────────

function createMcpServer() {
  const server = new McpServer({ name: "servicenow-mcp", version: "1.0.0" });

  for (const tool of tools) {
    server.tool(
      tool.name,
      tool.description,
      tool.inputSchema,
      async (args) => {
        try {
          return await tool.handler(args, config);
        } catch (err) {
          return {
            content: [{ type: "text", text: `Error: ${err.message}` }],
            isError: true,
          };
        }
      }
    );
  }

  return server;
}

// ─── Express ────────────────────────────────────────────────────────────────

const app = express();
app.use(express.json());

// Health check
app.get("/health", (_req, res) => {
  res.json({ status: "healthy", tools: tools.map(t => t.name) });
});

// MCP endpoint — this is what Postman connects to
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

// ─── Start ──────────────────────────────────────────────────────────────────

app.listen(3003, () => {
  console.log("\n🚀 MCP server ready");
  console.log("   Postman → HTTP → http://localhost:3003/mcp\n");
});