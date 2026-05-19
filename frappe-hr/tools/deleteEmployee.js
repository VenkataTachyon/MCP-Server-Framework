import axios from "axios";
import { z } from "zod";

export default {
  name: "employee_delete",
  description: "Permanently delete an Employee record from the system.",
  inputSchema: {
    employee_id: z.string().describe("The unique ID of the Employee to delete (e.g., 'HR-EMP-00002')")
  },

  async handler(args, config) {
    const { employee_id } = args;

    await axios.delete(
      `${config.apiBaseUrl}/api/resource/Employee/${encodeURIComponent(employee_id)}`,
      {
        headers: {
          "Authorization": `token ${process.env.FRAPPE_API_KEY}:${process.env.FRAPPE_API_SECRET}`
        },
        timeout: config.timeout
      }
    );

    return {
      content: [{ type: "text", text: `Successfully deleted Employee ${employee_id}` }]
    };
  }
};