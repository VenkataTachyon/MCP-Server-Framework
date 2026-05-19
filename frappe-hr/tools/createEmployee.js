import axios from "axios";
import { z } from "zod";

export default {
  name: "employee_create",
  description: "Create a brand new Employee record in Frappe with core parameters.",
  inputSchema: {
    first_name: z.string().describe("The employee's first name"),
    last_name: z.string().optional().describe("The employee's last name"),
    gender: z.string().describe("Gender identity: Male or Female"),
    date_of_birth: z.string().describe("Birthdate in YYYY-MM-DD format"),
    date_of_joining: z.string().describe("Joining date in YYYY-MM-DD format"),
    employment_type: z.string().optional().describe("E.g., 'Full-time', 'Intern', 'Part-time'"),
    designation: z.string().optional().describe("Job title e.g. 'Analyst' or 'Software Developer'"),
    department: z.string().optional().describe("Internal unit e.g. 'IT - TTD'")
  },

  async handler(args, config) {
    const response = await axios.post(
      `${config.apiBaseUrl}/api/resource/Employee`,
      {
        company: "Tachyon Technologies (Demo)",
        status: "Active",
        first_name: args.first_name,
        last_name: args.last_name || "",
        gender: args.gender,
        date_of_birth: args.date_of_birth,
        date_of_joining: args.date_of_joining,
        employment_type: args.employment_type || "Full-time",
        designation: args.designation,
        department: args.department
      },
      {
        headers: {
          "Authorization": `token ${process.env.FRAPPE_API_KEY}:${process.env.FRAPPE_API_SECRET}`,
          "Content-Type": "application/json"
        },
        timeout: config.timeout
      }
    );

    const emp = response.data.data;

    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          message: "Employee created successfully",
          employeeId: emp.name,
          fullName: emp.employee_name,
          designation: emp.designation,
          department: emp.department,
          status: emp.status
        }, null, 2)
      }]
    };
  }
};