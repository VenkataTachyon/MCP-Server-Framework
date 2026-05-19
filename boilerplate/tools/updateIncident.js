import axios from "axios";
import { z } from "zod";

export default {

  name: "updateIncident",

  description: "Update an existing ServiceNow incident",

  inputSchema: {
    incidentNumber: z.string().describe("Incident number like INC0010001"),
    state:          z.string().optional().describe("New, In Progress, On Hold, Resolved, Closed"),
    workNotes:      z.string().optional().describe("Internal work notes to add to the incident"),
    closeCode:      z.string().optional().describe("Required when resolving: Solution provided, Solved remotely, Not solved, Closed/Resolved by caller"),
    closeNotes:     z.string().optional().describe("Required when resolving: explanation of how the incident was resolved"),
  },

  async handler(args, config) {

    const basicAuth = Buffer.from(`${config.username}:${config.password}`).toString("base64");

    const axiosConfig = {
      headers: {
        "Accept":        "application/json",
        "Content-Type":  "application/json",
        "Authorization": `Basic ${basicAuth}`,
      },
      timeout: config.timeout,
    };

    // Step 1: Find incident by number
    const lookupResponse = await axios.get(
      `${config.baseUrl}/incident?sysparm_query=number=${args.incidentNumber}`,
      axiosConfig
    );

    const incident = lookupResponse.data.result[0];

    if (!incident) {
      return {
        content: [{ type: "text", text: `Incident ${args.incidentNumber} not found` }],
      };
    }

    // Step 2: Build update payload
    const stateMap = {
      "New": "1", "In Progress": "2", "On Hold": "3", "Resolved": "6", "Closed": "7",
    };

    const updatePayload = {};

    if (args.state) {
      updatePayload.state = stateMap[args.state] || args.state;
    }

    if (args.workNotes) {
      updatePayload.work_notes = args.workNotes;
    }

    // Resolved state requires close_code and close_notes
    if (args.state === "Resolved") {
      updatePayload.close_code  = args.closeCode  || "Solution provided";
      updatePayload.close_notes = args.closeNotes || args.workNotes || "Resolved";
    }

    // Step 3: Patch the incident
    const updateResponse = await axios.patch(
      `${config.baseUrl}/incident/${incident.sys_id}`,
      updatePayload,
      axiosConfig
    );

    const updated = updateResponse.data.result;

    const reverseStateMap = {
      "1": "New", "2": "In Progress", "3": "On Hold", "6": "Resolved", "7": "Closed",
    };

    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          incidentNumber: updated.number,
          state:          reverseStateMap[updated.state] || updated.state,
          updatedAt:      updated.sys_updated_on,
          workNotes:      args.workNotes || null,
        }, null, 2),
      }],
    };
  },
};