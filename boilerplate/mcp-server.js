import dotenv from "dotenv";
dotenv.config();

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

import { Server }
  from "@modelcontextprotocol/sdk/server/index.js";

import { StdioServerTransport }
  from "@modelcontextprotocol/sdk/server/stdio.js";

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
      "servicenow-mcp-server",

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
  Register Tools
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

/*
  Tool Execution
*/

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
      `Executing tool: ${name}`
    );

    return await selectedTool.handler(
      args,
      config
    );
  }
);

/*
  Start MCP Server
*/

const transport =
  new StdioServerTransport();

await server.connect(
  transport
);

console.log(
  "Official MCP Server running"
);