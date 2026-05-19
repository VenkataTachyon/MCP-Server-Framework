import dotenv from "dotenv";
dotenv.config();

import express from "express";

import fs from "fs";
import path from "path";

import { fileURLToPath } from "url";

import { Server }
  from "@modelcontextprotocol/sdk/server/index.js";

import {
  ListToolsRequestSchema,
  CallToolRequestSchema
}
from "@modelcontextprotocol/sdk/types.js";

/*
  Resolve Paths
*/

const __filename =
  fileURLToPath(import.meta.url);

const __dirname =
  path.dirname(__filename);

/*
  Config
*/

const config = {

  baseUrl:
    process.env.SERVICENOW_BASE_URL,

  username:
    process.env.SERVICENOW_USERNAME,

  password:
    process.env.SERVICENOW_PASSWORD,

  timeout: 30000
};

/*
  MCP Server
*/

const server = new Server(

  {
    name:
      "servicenow-mcp-http",

    version:
      "1.0.0"
  },

  {
    capabilities: {
      tools: {}
    }
  }
);

/*
  Dynamic Tool Loading
*/

const tools = [];

const toolsPath =
  path.join(__dirname, "tools");

const toolFiles =
  fs.readdirSync(toolsPath);

for (const file of toolFiles) {

  if (file.endsWith(".js")) {

    const toolModule =
      await import(`./tools/${file}`);

    tools.push(toolModule.default);

    console.log(
      `Loaded tool: ${toolModule.default.name}`
    );
  }
}

/*
  Register MCP SDK Tool Handlers
*/

server.setRequestHandler(

  ListToolsRequestSchema,

  async () => {

    return {

      tools: tools.map(tool => ({

        name:
          tool.name,

        description:
          tool.description,

        inputSchema:
          tool.inputSchema

      }))
    };
  }
);

server.setRequestHandler(

  CallToolRequestSchema,

  async (request) => {

    const {
      name,
      arguments: args
    } = request.params;

    const selectedTool =
      tools.find(
        t => t.name === name
      );

    if (!selectedTool) {

      throw new Error(
        `Tool '${name}' not found`
      );
    }

    console.log(
      `Executing tool via MCP SDK: ${name}`
    );

    return await selectedTool.handler(
      args,
      config
    );
  }
);

/*
  Express HTTP Runtime
*/

const app = express();

app.use(express.json());

/*
  Health Endpoint
*/

app.get("/health", (req, res) => {

  res.json({

    status: "healthy",

    toolCount:
      tools.length,

    tools:
      tools.map(t => t.name)

  });
});

/*
  HTTP Tool Discovery
*/

app.get("/mcp/tools", (req, res) => {

  res.json({

    tools: tools.map(tool => ({

      name:
        tool.name,

      description:
        tool.description,

      inputSchema:
        tool.inputSchema

    }))
  });
});

/*
  HTTP Tool Execution
*/

app.post("/mcp/call", async (req, res) => {

  try {

    const {
      name,
      arguments: args
    } = req.body;

    const selectedTool =
      tools.find(
        t => t.name === name
      );

    if (!selectedTool) {

      return res.status(404).json({

        success: false,

        error:
          `Tool '${name}' not found`
      });
    }

    console.log(
      `Executing tool via HTTP: ${name}`
    );

    const result =
      await selectedTool.handler(
        args,
        config
      );

    return res.json(result);

  } catch (error) {

    console.error(error);

    return res.status(500).json({

      success: false,

      error:
        error.message
    });
  }
});

/*
  Start HTTP Server
*/

app.listen(3002, () => {

  console.log(
    "HTTP MCP Server running on port 3002"
  );
});