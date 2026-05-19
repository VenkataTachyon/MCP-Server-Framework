import axios from "axios";
import { z } from "zod";

export default {

  name: "getIncident",

  description: "Retrieve ServiceNow incident details by incident number",

  inputSchema: {
    incidentNumber: z.string().describe("Incident number like INC0010001"),
  },

  async handler({ incidentNumber }, config) {

    const response = await axios.get(
      `${config.baseUrl}/incident?sysparm_query=number=${incidentNumber}`,
      {
        auth:    { username: config.username, password: config.password },
        headers: { "Accept": "application/json" },
        timeout: config.timeout,
      }
    );

    const incident = response.data.result[0];

    if (!incident) {
      return {
        content: [{ type: "text", text: `Incident ${incidentNumber} not found` }],
      };
    }

    const priorityMap = {
      "1": "Critical", "2": "High", "3": "Moderate", "4": "Low", "5": "Planning",
    };

    const stateMap = {
      "1": "New", "2": "In Progress", "3": "On Hold", "6": "Resolved", "7": "Closed",
    };

    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          number:           incident.number,
          shortDescription: incident.short_description,
          state:            stateMap[incident.state]        || incident.state,
          priority:         priorityMap[incident.priority]  || incident.priority,
          category:         incident.category,
          caller:           incident.caller_id?.display_value,
          assignedTo:       incident.assigned_to?.display_value,
          openedAt:         incident.opened_at,
        }, null, 2),
      }],
    };
  },
};