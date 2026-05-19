/**
 * api-server.js — Inventory REST API
 *
 * Wraps PostgreSQL with a clean REST API.
 * The MCP server calls this API — keeping DB logic separate from MCP logic.
 *
 * Start: node api-server.js   (port 4001)
 *
 * Endpoints:
 *   GET  /api/products/:id          — get product by ID
 *   GET  /api/products?search=&category=&status=  — search/filter
 *   POST /api/products              — create product
 *   PATCH /api/products/:id         — update product
 *   GET  /health                    — health check
 */

import dotenv   from "dotenv";
dotenv.config();

import express  from "express";
import pool     from "./db/pool.js";

const app  = express();
app.use(express.json());

// ── Helper: format product row for API response ───────────────────────────

function formatProduct(row) {
  const available = row.quantity_on_hand - row.quantity_reserved;
  const stockStatus =
    row.status === "discontinued"  ? "DISCONTINUED" :
    row.status === "out_of_stock"  ? "OUT OF STOCK"  :
    available   <= 0               ? "OUT OF STOCK"  :
    available   <= row.reorder_point ? "LOW STOCK"   :
                                       "IN STOCK";

  return {
    id:                row.id,
    sku:               row.sku,
    name:              row.name,
    description:       row.description,
    category:          row.category_name || null,
    unitPrice:         parseFloat(row.unit_price),
    currency:          row.currency,
    quantityOnHand:    row.quantity_on_hand,
    quantityReserved:  row.quantity_reserved,
    quantityAvailable: Math.max(0, available),
    reorderPoint:      row.reorder_point,
    warehouse:         row.warehouse,
    unit:              row.unit,
    status:            row.status,
    stockStatus,
    createdAt:         row.created_at,
    updatedAt:         row.updated_at,
  };
}

// ── Base query with category join ─────────────────────────────────────────

const BASE_QUERY = `
  SELECT p.*, c.name AS category_name
  FROM   products p
  LEFT JOIN categories c ON c.id = p.category_id
`;

// ── GET /api/products/:id ─────────────────────────────────────────────────

app.get("/api/products/:id", async (req, res) => {
  try {
    const { id } = req.params;

    // Support lookup by numeric ID or SKU
    const query = isNaN(id)
      ? `${BASE_QUERY} WHERE p.sku = $1`
      : `${BASE_QUERY} WHERE p.id  = $1`;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: `Product '${id}' not found` });
    }

    res.json({ data: formatProduct(result.rows[0]) });

  } catch (err) {
    console.error("GET /api/products/:id error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/products?search=&category=&status=&lowStock=true ─────────────

app.get("/api/products", async (req, res) => {
  try {
    const { search, category, status, lowStock } = req.query;

    const conditions = [];
    const values     = [];
    let   idx        = 1;

    if (search) {
      conditions.push(`(p.name ILIKE $${idx} OR p.sku ILIKE $${idx} OR p.description ILIKE $${idx})`);
      values.push(`%${search}%`);
      idx++;
    }

    if (category) {
      conditions.push(`c.name ILIKE $${idx}`);
      values.push(`%${category}%`);
      idx++;
    }

    if (status) {
      conditions.push(`p.status = $${idx}`);
      values.push(status);
      idx++;
    }

    if (lowStock === "true") {
      conditions.push(`(p.quantity_on_hand - p.quantity_reserved) <= p.reorder_point`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const query = `${BASE_QUERY} ${where} ORDER BY p.name LIMIT 50`;

    const result = await pool.query(query, values);

    res.json({
      data:  result.rows.map(formatProduct),
      total: result.rows.length,
    });

  } catch (err) {
    console.error("GET /api/products error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/products ────────────────────────────────────────────────────

app.post("/api/products", async (req, res) => {
  try {
    const {
      sku, name, description, category,
      unitPrice, quantityOnHand, reorderPoint,
      warehouse, unit, currency,
    } = req.body;

    // Validate required fields
    if (!sku || !name || !unitPrice) {
      return res.status(400).json({ error: "sku, name, and unitPrice are required" });
    }

    // Resolve category ID
    let categoryId = null;
    if (category) {
      const catResult = await pool.query(
        `SELECT id FROM categories WHERE name ILIKE $1`, [category]
      );
      if (catResult.rows.length > 0) {
        categoryId = catResult.rows[0].id;
      } else {
        // Auto-create category if it doesn't exist
        const newCat = await pool.query(
          `INSERT INTO categories (name) VALUES ($1) RETURNING id`, [category]
        );
        categoryId = newCat.rows[0].id;
      }
    }

    const result = await pool.query(`
      INSERT INTO products
        (sku, name, description, category_id, unit_price, currency,
         quantity_on_hand, reorder_point, warehouse, unit)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      RETURNING *
    `, [
      sku, name, description || null, categoryId,
      unitPrice, currency || "INR",
      quantityOnHand || 0, reorderPoint || 10,
      warehouse || "WH-Default", unit || "PCS",
    ]);

    // Fetch with category name for full response
    const full = await pool.query(`${BASE_QUERY} WHERE p.id = $1`, [result.rows[0].id]);

    res.status(201).json({ data: formatProduct(full.rows[0]) });

  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({ error: `SKU '${req.body.sku}' already exists` });
    }
    console.error("POST /api/products error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── PATCH /api/products/:id ───────────────────────────────────────────────

app.patch("/api/products/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: "No fields provided to update" });
    }

    // Map API field names → DB column names
    const fieldMap = {
      name:             "name",
      description:      "description",
      unitPrice:        "unit_price",
      currency:         "currency",
      quantityOnHand:   "quantity_on_hand",
      quantityReserved: "quantity_reserved",
      reorderPoint:     "reorder_point",
      warehouse:        "warehouse",
      unit:             "unit",
      status:           "status",
    };

    const setClauses = [];
    const values     = [];
    let   idx        = 1;

    for (const [apiField, dbCol] of Object.entries(fieldMap)) {
      if (updates[apiField] !== undefined) {
        setClauses.push(`${dbCol} = $${idx}`);
        values.push(updates[apiField]);
        idx++;
      }
    }

    if (setClauses.length === 0) {
      return res.status(400).json({ error: "No valid fields to update" });
    }

    // Support lookup by ID or SKU
    const whereClause = isNaN(id) ? `p.sku = $${idx}` : `p.id = $${idx}`;
    values.push(id);

    const updateResult = await pool.query(`
      UPDATE products p SET ${setClauses.join(", ")}
      WHERE ${whereClause.replace("p.", "")}
      RETURNING id
    `, values);

    if (updateResult.rows.length === 0) {
      return res.status(404).json({ error: `Product '${id}' not found` });
    }

    const full = await pool.query(`${BASE_QUERY} WHERE p.id = $1`, [updateResult.rows[0].id]);

    res.json({ data: formatProduct(full.rows[0]) });

  } catch (err) {
    console.error("PATCH /api/products/:id error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── GET /health ───────────────────────────────────────────────────────────

const startedAt = Date.now();

app.get("/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    const uptime = Math.floor((Date.now() - startedAt) / 1000);
    res.json({ status: "healthy", database: "connected", uptime: `${uptime}s` });
  } catch (err) {
    res.status(500).json({ status: "unhealthy", database: err.message });
  }
});

// ── Start ─────────────────────────────────────────────────────────────────

const PORT = process.env.API_PORT || 4001;

app.listen(PORT, () => {
  console.log(`\n🗄️  Inventory REST API running on http://localhost:${PORT}`);
  console.log(`   GET  /api/products/:id`);
  console.log(`   GET  /api/products?search=&category=&status=&lowStock=true`);
  console.log(`   POST /api/products`);
  console.log(`   PATCH /api/products/:id\n`);
});