/**
 * tools/getProduct.js
 * Retrieves a product by its ID or SKU from the inventory database.
 */

import axios from "axios";
import { z } from "zod";

export default {

  name: "getProduct",

  description:
    "Retrieves a product from the inventory database by its numeric ID or SKU code. " +
    "Returns product name, category, price, stock levels, warehouse location, and stock status. " +
    "Use when someone asks about a specific product, its price, or stock availability.",

  inputSchema: {
    id: z.string().describe("Product numeric ID (e.g. '1') or SKU code (e.g. 'ELEC-001')"),
  },

  async handler({ id }, config) {
    const response = await axios.get(
      `${config.apiBaseUrl}/api/products/${encodeURIComponent(id)}`,
      { timeout: config.timeout || 30000 }
    );

    const p = response.data.data;

    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          id:                p.id,
          sku:               p.sku,
          name:              p.name,
          description:       p.description,
          category:          p.category,
          unitPrice:         `${p.currency} ${p.unitPrice.toLocaleString("en-IN")}`,
          quantityOnHand:    p.quantityOnHand,
          quantityReserved:  p.quantityReserved,
          quantityAvailable: p.quantityAvailable,
          reorderPoint:      p.reorderPoint,
          warehouse:         p.warehouse,
          unit:              p.unit,
          stockStatus:       p.stockStatus,
          status:            p.status,
          updatedAt:         p.updatedAt,
        }, null, 2),
      }],
    };
  },
};