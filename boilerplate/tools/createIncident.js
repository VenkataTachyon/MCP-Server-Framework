import axios from "axios";
import { z } from "zod";

export default {

  name: "createIncident",

  description: "Create a new ServiceNow incident",

  inputSchema: {
    shortDescription: z.string().describe("Short summary of the issue"),
    description:      z.string().optional().describe("Detailed issue description"),
    category:         z.string().optional().describe("Incident category"),
    priority:         z.string().optional().describe("Priority: Critical, High, Moderate, Low"),
  },

  async handler(args, config) {

    const response = await axios.post(

      `${config.baseUrl}/incident`,

      {
        short_description: args.shortDescription,
        description:       args.description || "",
        category:          args.category || "software",

        impact:
          args.priority === "Critical" ? "1"
          : args.priority === "High"     ? "2"
          : args.priority === "Moderate" ? "2"
          : "3",

        urgency:
          args.priority === "Critical" ? "1"
          : args.priority === "High"     ? "2"
          : args.priority === "Moderate" ? "2"
          : "3",
      },

      {
        auth:    { username: config.username, password: config.password },
        headers: { "Accept": "application/json", "Content-Type": "application/json" },
        timeout: config.timeout,
      }
    );

    const stateMap = {
      "1": "New", "2": "In Progress", "3": "On Hold", "6": "Resolved", "7": "Closed",
    };

    const priorityMapReverse = {
      "1": "Critical", "2": "High", "3": "Moderate", "4": "Low", "5": "Planning",
    };

    const incident = response.data.result;

    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          incidentNumber:   incident.number,
          sysId:            incident.sys_id,
          shortDescription: incident.short_description,
          state:            stateMap[incident.state]            || incident.state,
          priority:         priorityMapReverse[incident.priority] || incident.priority,
          createdAt:        incident.sys_created_on,
        }, null, 2),
      }],
    };
  },
};