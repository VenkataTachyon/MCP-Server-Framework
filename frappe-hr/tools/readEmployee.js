import axios from "axios";
import { z } from "zod";

export default {
  name: "employee_read",
  description: "Read a specific employee profile by ID, or list all employees if no ID is provided.",
  inputSchema: {
    employee_id: z.string().optional().describe("Optional specific Employee ID (e.g., 'HR-EMP-00001') to look up details")
  },

  async handler(args, config) {
    const { employee_id } = args;
    const url = employee_id 
      ? `${config.apiBaseUrl}/api/resource/Employee/${encodeURIComponent(employee_id)}`
      : `${config.apiBaseUrl}/api/resource/Employee`;

    const response = await axios.get(url, {
      headers: {
        "Authorization": `token ${process.env.FRAPPE_API_KEY}:${process.env.FRAPPE_API_SECRET}`
      },
      timeout: config.timeout
    });

    return {
      content: [{ type: "text", text: JSON.stringify(response.data, null, 2) }]
    };
  }
};