import express from "express";
import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import logger
  from "./middleware/logger.js";

import errorHandler
  from "./middleware/errorHandler.js";

const app = express();
app.use(logger);
app.use(express.json());

/*
  Config
*/
dotenv.config();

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
  Resolve directory paths
*/

const __filename =
  fileURLToPath(import.meta.url);

const __dirname =
  path.dirname(__filename);

/*
  Dynamic Tool Loader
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
  Health Endpoint
*/

app.get("/health", (req, res) => {

  res.json({

    status: "healthy",

    tools: tools.length,

    toolNames:
      tools.map(t => t.name),

    uptime:
      process.uptime()

  });
});

/*
  MCP Discovery
*/

app.get("/mcp", (req, res) => {

  res.json({

    tools: tools.map(tool => ({

      name: tool.name,

      description:
        tool.description,

      inputSchema:
        tool.inputSchema

    }))
  });
});

/*
  MCP Invocation
*/

app.post("/mcp", async (req, res) => {

  try {

    const {
      tool,
      arguments: args
    } = req.body;

    const selectedTool =
      tools.find(t => t.name === tool);

    if (!selectedTool) {

      return res.status(404).json({

        success: false,

        error: {
          message:
            `Tool '${tool}' not found`,
          status: 404,
          timestamp:
            new Date().toISOString()
        }

      });
    }

    const result =
      await selectedTool.handler(
        args,
        config
      );

    return res.json(result);

  } catch (error) {

    return errorHandler(
      error,
      req,
      res
    );
  }
});

/*
  Start Server
*/

app.listen(3001, () => {

  console.log(
    "MCP Server running on port 3001"
  );

  console.log(
    `Loaded ${tools.length} tools`
  );
});