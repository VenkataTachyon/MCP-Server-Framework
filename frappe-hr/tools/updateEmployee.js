import axios from "axios";
import { z } from "zod";

export default {
  name: "employee_update",
  description: "Update fields on an existing Employee profile record.",
  inputSchema: {
    employee_id: z.string().describe("The specific Employee ID (e.g., 'HR-EMP-00001') to update"),
    designation: z.string().optional().describe("Update job description title"),
    department: z.string().optional().describe("Update internal operating segment unit")
  },

  async handler(args, config) {
    const { employee_id, ...updateData } = args;

    const response = await axios.put(
      `${config.apiBaseUrl}/api/resource/Employee/${encodeURIComponent(employee_id)}`,
      updateData,
      {
        headers: {
          "Authorization": `token ${process.env.FRAPPE_API_KEY}:${process.env.FRAPPE_API_SECRET}`,
          "Content-Type": "application/json"
        },
        timeout: config.timeout
      }
    );

    return {
      content: [{ type: "text", text: JSON.stringify(response.data, null, 2) }]
    };
  }
};