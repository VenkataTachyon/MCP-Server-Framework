/**
 * db/pool.js — PostgreSQL Connection Pool
 * Shared across all API routes. Import this instead of creating new clients.
 */

import pg     from "pg";
import dotenv from "dotenv";
dotenv.config();

const { Pool } = pg;

const pool = new Pool({
  host:     process.env.PGHOST     || "localhost",
  port:     process.env.PGPORT     || 5432,
  user:     process.env.PGUSER     || "postgres",
  password: process.env.PGPASSWORD || "postgres",
  database: process.env.PGDATABASE || "inventory_db",
  max:      10,       // max connections in pool
  idleTimeoutMillis: 30000,
});

pool.on("error", (err) => {
  console.error("PostgreSQL pool error:", err.message);
});

export default pool;