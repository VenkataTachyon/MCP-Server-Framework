/**
 * tools/updateProduct.js
 * Updates an existing product in the inventory database.
 */

import axios from "axios";
import { z } from "zod";

export default {

  name: "updateProduct",

  description:
    "Updates an existing product in the inventory database. " +
    "Identify the product by its numeric ID or SKU. " +
    "Can update price, stock quantity, warehouse, status, or any other field. " +
    "Use when someone asks to update a product price, restock an item, " +
    "mark a product as discontinued, or change warehouse location.",

  inputSchema: {
    id:               z.string().describe("Product ID or SKU to update e.g. '1' or 'ELEC-001'"),
    name:             z.string().optional().describe("New product name"),
    description:      z.string().optional().describe("New product description"),
    unitPrice:        z.number().optional().describe("New unit price in INR"),
    quantityOnHand:   z.number().optional().describe("New stock quantity on hand"),
    quantityReserved: z.number().optional().describe("New reserved quantity"),
    reorderPoint:     z.number().optional().describe("New reorder point level"),
    warehouse:        z.string().optional().describe("New warehouse location"),
    unit:             z.string().optional().describe("New unit of measurement"),
    status:           z.string().optional().describe("New status: active, discontinued, out_of_stock"),
  },

  async handler({ id, ...updates }, config) {
    // Remove undefined fields
    const payload = Object.fromEntries(
      Object.entries(updates).filter(([, v]) => v !== undefined)
    );

    if (Object.keys(payload).length === 0) {
      return {
        content: [{
          type: "text",
          text: JSON.stringify({ error: "No fields provided to update" }, null, 2),
        }],
        isError: true,
      };
    }

    const response = await axios.patch(
      `${config.apiBaseUrl}/api/products/${encodeURIComponent(id)}`,
      payload,
      { timeout: config.timeout || 30000 }
    );

    const p = response.data.data;

    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          message:           "Product updated successfully",
          id:                p.id,
          sku:               p.sku,
          name:              p.name,
          category:          p.category,
          unitPrice:         `INR ${p.unitPrice.toLocaleString("en-IN")}`,
          quantityOnHand:    p.quantityOnHand,
          quantityAvailable: p.quantityAvailable,
          stockStatus:       p.stockStatus,
          status:            p.status,
          warehouse:         p.warehouse,
          updatedAt:         p.updatedAt,
        }, null, 2),
      }],
    };
  },
};