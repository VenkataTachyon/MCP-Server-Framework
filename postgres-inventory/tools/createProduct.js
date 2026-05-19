/**
 * tools/createProduct.js
 * Creates a new product in the inventory database.
 */

import axios from "axios";
import { z } from "zod";

export default {

  name: "createProduct",

  description:
    "Creates a new product in the inventory database. " +
    "Requires SKU, product name, and unit price. " +
    "Category, warehouse, quantity, and other fields are optional. " +
    "Use when someone asks to add a new product or register a new item in inventory.",

  inputSchema: {
    sku:           z.string().describe("Unique SKU code e.g. ELEC-006"),
    name:          z.string().describe("Full product name"),
    description:   z.string().optional().describe("Product description"),
    category:      z.string().optional().describe("Category name: Electronics, Raw Materials, Office Supplies, Machinery"),
    unitPrice:     z.number().describe("Unit price in INR"),
    quantityOnHand: z.number().optional().describe("Initial stock quantity (default 0)"),
    reorderPoint:  z.number().optional().describe("Stock level that triggers reorder alert (default 10)"),
    warehouse:     z.string().optional().describe("Warehouse location e.g. WH-Mumbai-01"),
    unit:          z.string().optional().describe("Unit of measurement: PCS, KG, MTR, REAM, PACK (default PCS)"),
  },

  async handler(args, config) {
    const response = await axios.post(
      `${config.apiBaseUrl}/api/products`,
      {
        sku:            args.sku,
        name:           args.name,
        description:    args.description,
        category:       args.category,
        unitPrice:      args.unitPrice,
        quantityOnHand: args.quantityOnHand || 0,
        reorderPoint:   args.reorderPoint   || 10,
        warehouse:      args.warehouse      || "WH-Default",
        unit:           args.unit           || "PCS",
        currency:       "INR",
      },
      { timeout: config.timeout || 30000 }
    );

    const p = response.data.data;

    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          message:    "Product created successfully",
          id:         p.id,
          sku:        p.sku,
          name:       p.name,
          category:   p.category,
          unitPrice:  `INR ${p.unitPrice.toLocaleString("en-IN")}`,
          stock:      p.quantityOnHand,
          warehouse:  p.warehouse,
          status:     p.status,
          createdAt:  p.createdAt,
        }, null, 2),
      }],
    };
  },
};