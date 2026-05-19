/**
 * tools/searchProducts.js
 * Search and filter products from the inventory database.
 */

import axios from "axios";
import { z } from "zod";

export default {

  name: "searchProducts",

  description:
    "Searches and filters products in the inventory database. " +
    "Can search by name or SKU keyword, filter by category, filter by status, " +
    "or find all low-stock items that need reordering. " +
    "Use when someone asks to find products, list inventory, or check what needs restocking.",

  inputSchema: {
    search:   z.string().optional().describe("Keyword to search in product name, SKU, or description"),
    category: z.string().optional().describe("Filter by category: Electronics, Raw Materials, Office Supplies, Machinery"),
    status:   z.string().optional().describe("Filter by status: active, discontinued, out_of_stock"),
    lowStock: z.string().optional().describe("Pass 'true' to show only products below reorder point"),
  },

  async handler({ search, category, status, lowStock }, config) {
    const params = new URLSearchParams();
    if (search)   params.append("search",   search);
    if (category) params.append("category", category);
    if (status)   params.append("status",   status);
    if (lowStock) params.append("lowStock",  lowStock);

    const response = await axios.get(
      `${config.apiBaseUrl}/api/products?${params.toString()}`,
      { timeout: config.timeout || 30000 }
    );

    const { data, total } = response.data;

    if (total === 0) {
      return {
        content: [{
          type: "text",
          text: JSON.stringify({ message: "No products found matching your criteria", total: 0 }, null, 2),
        }],
      };
    }

    const summary = data.map(p => ({
      id:                p.id,
      sku:               p.sku,
      name:              p.name,
      category:          p.category,
      unitPrice:         `${p.currency} ${p.unitPrice.toLocaleString("en-IN")}`,
      quantityAvailable: p.quantityAvailable,
      warehouse:         p.warehouse,
      stockStatus:       p.stockStatus,
    }));

    return {
      content: [{
        type: "text",
        text: JSON.stringify({ total, products: summary }, null, 2),
      }],
    };
  },
};