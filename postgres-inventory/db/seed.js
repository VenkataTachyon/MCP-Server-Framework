/**
 * db/seed.js — Database Setup + Seed Script
 *
 * Run once to create the database schema and load sample data:
 *   node db/seed.js
 *
 * What it does:
 *   1. Connects to PostgreSQL using .env credentials
 *   2. Creates the `inventory_db` database if it doesn't exist
 *   3. Creates the `products` and `categories` tables
 *   4. Inserts 15 sample products across 4 categories
 */

import pg     from "pg";
import dotenv from "dotenv";
dotenv.config();

const { Client } = pg;

// ── Step 1: Connect to default postgres DB and create inventory_db ─────────

async function createDatabase() {
  const client = new Client({
    host:     process.env.PGHOST     || "localhost",
    port:     process.env.PGPORT     || 5432,
    user:     process.env.PGUSER     || "postgres",
    password: process.env.PGPASSWORD || "postgres",
    database: "postgres", // connect to default first
  });

  await client.connect();

  const dbName = process.env.PGDATABASE || "inventory_db";
  const exists = await client.query(
    `SELECT 1 FROM pg_database WHERE datname = $1`, [dbName]
  );

  if (exists.rows.length === 0) {
    await client.query(`CREATE DATABASE ${dbName}`);
    console.log(`✅ Created database: ${dbName}`);
  } else {
    console.log(`ℹ️  Database already exists: ${dbName}`);
  }

  await client.end();
}

// ── Step 2: Create tables and seed data ───────────────────────────────────

async function seedDatabase() {
  const client = new Client({
    host:     process.env.PGHOST     || "localhost",
    port:     process.env.PGPORT     || 5432,
    user:     process.env.PGUSER     || "postgres",
    password: process.env.PGPASSWORD || "postgres",
    database: process.env.PGDATABASE || "inventory_db",
  });

  await client.connect();

  // ── Create categories table
  await client.query(`
    CREATE TABLE IF NOT EXISTS categories (
      id          SERIAL PRIMARY KEY,
      name        VARCHAR(100) NOT NULL UNIQUE,
      description TEXT,
      created_at  TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  // ── Create products table
  await client.query(`
    CREATE TABLE IF NOT EXISTS products (
      id                SERIAL PRIMARY KEY,
      sku               VARCHAR(50)     NOT NULL UNIQUE,
      name              VARCHAR(200)    NOT NULL,
      description       TEXT,
      category_id       INT             REFERENCES categories(id),
      unit_price        NUMERIC(12,2)   NOT NULL,
      currency          VARCHAR(3)      DEFAULT 'INR',
      quantity_on_hand  INT             DEFAULT 0,
      quantity_reserved INT             DEFAULT 0,
      reorder_point     INT             DEFAULT 10,
      warehouse         VARCHAR(100),
      unit              VARCHAR(20)     DEFAULT 'PCS',
      status            VARCHAR(20)     DEFAULT 'active'
                        CHECK (status IN ('active','discontinued','out_of_stock')),
      created_at        TIMESTAMPTZ     DEFAULT NOW(),
      updated_at        TIMESTAMPTZ     DEFAULT NOW()
    )
  `);

  // ── Auto-update updated_at on row change
  await client.query(`
    CREATE OR REPLACE FUNCTION update_updated_at()
    RETURNS TRIGGER AS $$
    BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
    $$ LANGUAGE plpgsql
  `);

  await client.query(`
    DROP TRIGGER IF EXISTS set_updated_at ON products;
    CREATE TRIGGER set_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW EXECUTE FUNCTION update_updated_at()
  `);

  console.log("✅ Tables created");

  // ── Seed categories
  const categories = [
    { name: "Electronics",   description: "Electronic components and devices" },
    { name: "Raw Materials", description: "Industrial raw materials" },
    { name: "Office Supplies", description: "Office and stationery products" },
    { name: "Machinery",     description: "Industrial machinery and parts" },
  ];

  for (const cat of categories) {
    await client.query(`
      INSERT INTO categories (name, description)
      VALUES ($1, $2)
      ON CONFLICT (name) DO NOTHING
    `, [cat.name, cat.description]);
  }

  console.log("✅ Categories seeded");

  // ── Seed products
  const products = [
    // Electronics
    { sku:"ELEC-001", name:"Laptop Dell Inspiron 15",        desc:"15.6 inch, 16GB RAM, 512GB SSD",    cat:"Electronics",    price:75000,  qty:120, reserved:15, reorder:20, warehouse:"WH-Mumbai-01",  unit:"PCS" },
    { sku:"ELEC-002", name:"HP LaserJet Printer MFP",        desc:"Multifunction laser printer",        cat:"Electronics",    price:28000,  qty:45,  reserved:5,  reorder:10, warehouse:"WH-Mumbai-01",  unit:"PCS" },
    { sku:"ELEC-003", name:"Logitech Wireless Mouse",        desc:"Ergonomic wireless mouse 2.4GHz",    cat:"Electronics",    price:1500,   qty:500, reserved:50, reorder:100, warehouse:"WH-Pune-02",   unit:"PCS" },
    { sku:"ELEC-004", name:"Samsung 27 inch Monitor",        desc:"Full HD IPS display",                cat:"Electronics",    price:18000,  qty:80,  reserved:10, reorder:15, warehouse:"WH-Mumbai-01",  unit:"PCS" },
    { sku:"ELEC-005", name:"UPS 1KVA APC",                   desc:"Uninterrupted power supply 1KVA",    cat:"Electronics",    price:8500,   qty:30,  reserved:5,  reorder:10, warehouse:"WH-Chennai-03", unit:"PCS" },
    // Raw Materials
    { sku:"RAW-001",  name:"Steel Coil 3mm",                 desc:"Hot rolled steel coil 3mm thickness",cat:"Raw Materials",  price:18000,  qty:1200,reserved:50, reorder:200, warehouse:"WH-Mumbai-01", unit:"KG"  },
    { sku:"RAW-002",  name:"Copper Wire 6mm",                desc:"Electrical grade copper wire",        cat:"Raw Materials",  price:2150,   qty:3000,reserved:200,reorder:500, warehouse:"WH-Chennai-03",unit:"MTR" },
    { sku:"RAW-003",  name:"Aluminium Sheet 2mm",            desc:"Industrial aluminium sheet",          cat:"Raw Materials",  price:8750,   qty:45,  reserved:100,reorder:200, warehouse:"WH-Pune-02",   unit:"KG"  },
    // Office Supplies
    { sku:"OFF-001",  name:"A4 Paper Ream 500 Sheets",       desc:"80 GSM premium A4 paper",            cat:"Office Supplies", price:350,   qty:2000,reserved:100,reorder:500, warehouse:"WH-Delhi-04",  unit:"REAM"},
    { sku:"OFF-002",  name:"Whiteboard Markers Set",         desc:"Pack of 12 assorted colors",         cat:"Office Supplies", price:250,   qty:800, reserved:50, reorder:200, warehouse:"WH-Delhi-04",  unit:"PACK"},
    { sku:"OFF-003",  name:"Office Chair Ergonomic",         desc:"Adjustable lumbar support chair",    cat:"Office Supplies", price:12000, qty:60,  reserved:10, reorder:15, warehouse:"WH-Mumbai-01",  unit:"PCS" },
    { sku:"OFF-004",  name:"Standing Desk",                  desc:"Height adjustable sit-stand desk",   cat:"Office Supplies", price:25000, qty:20,  reserved:5,  reorder:5,  warehouse:"WH-Mumbai-01",  unit:"PCS" },
    // Machinery
    { sku:"MACH-001", name:"Industrial Drill Press",         desc:"12-speed bench drill press 350W",    cat:"Machinery",      price:45000,  qty:15,  reserved:2,  reorder:5,  warehouse:"WH-Pune-02",    unit:"PCS" },
    { sku:"MACH-002", name:"Hydraulic Jack 5 Ton",           desc:"Heavy duty floor hydraulic jack",    cat:"Machinery",      price:6500,   qty:40,  reserved:8,  reorder:10, warehouse:"WH-Chennai-03", unit:"PCS" },
    { sku:"MACH-003", name:"Air Compressor 50L",             desc:"Oil-free portable air compressor",   cat:"Machinery",      price:18500,  qty:0,   reserved:0,  reorder:5,  warehouse:"WH-Pune-02",    unit:"PCS", status:"out_of_stock" },
  ];

  for (const p of products) {
    // Get category ID
    const catRow = await client.query(
      `SELECT id FROM categories WHERE name = $1`, [p.cat]
    );
    const catId = catRow.rows[0]?.id;

    await client.query(`
      INSERT INTO products
        (sku, name, description, category_id, unit_price, quantity_on_hand,
         quantity_reserved, reorder_point, warehouse, unit, status)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
      ON CONFLICT (sku) DO UPDATE SET
        name              = EXCLUDED.name,
        unit_price        = EXCLUDED.unit_price,
        quantity_on_hand  = EXCLUDED.quantity_on_hand,
        quantity_reserved = EXCLUDED.quantity_reserved,
        status            = EXCLUDED.status
    `, [
      p.sku, p.name, p.desc, catId, p.price,
      p.qty, p.reserved, p.reorder, p.warehouse,
      p.unit, p.status || "active"
    ]);
  }

  console.log(`✅ Seeded ${products.length} products`);

  await client.end();
  console.log("\n🎉 Database ready! Run: npm run api (then npm start)");
}

// ── Run ───────────────────────────────────────────────────────────────────

try {
  await createDatabase();
  await seedDatabase();
} catch (err) {
  console.error("❌ Seed failed:", err.message);
  process.exit(1);
}