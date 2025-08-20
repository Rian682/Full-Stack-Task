require('dotenv').config();
const fs = require('fs');
const mysql = require('mysql2/promise');

const DB_HOST = process.env.DB_HOST || 'localhost';
const DB_USER = process.env.DB_USER || 'root';
const DB_PASS = process.env.DB_PASS || '';
const DB_NAME = process.env.DB_NAME || 'shopdb';

function normalizeProduct(p) {
  return {
    id: Number(p.id),
    name: (p.name || p.title || p.product_name || '').toString().trim(),
    description: p.description || '',
    price: Number(p.price || 0),
    image: p.image || '',
    stock: Number(p.stock || 0)
  };
}

function validate(p) {
  const problems = [];
  if (!Number.isFinite(p.id)) problems.push('invalid id');
  if (!p.name) problems.push('missing name/title');
  if (!Number.isFinite(p.price)) problems.push('invalid price');
  return problems;
}

async function ensureDatabaseExists() {
  const conn = await mysql.createConnection({
    host: DB_HOST,
    user: DB_USER,
    password: DB_PASS,
    multipleStatements: true
  });
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\`;`);
  await conn.end();
  console.log(`Database checked/created: ${DB_NAME}`);
}

(async function run() {
  try {
    await ensureDatabaseExists();

    const pool = mysql.createPool({
      host: DB_HOST,
      user: DB_USER,
      password: DB_PASS,
      database: DB_NAME,
      waitForConnections: true,
      connectionLimit: 5
    });

    await pool.query(`
      CREATE TABLE IF NOT EXISTS products (
        id INT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        price DECIMAL(10,2) NOT NULL,
        image VARCHAR(255),
        stock INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB;
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS cart (
        id INT AUTO_INCREMENT PRIMARY KEY,
        product_id INT NOT NULL,
        quantity INT NOT NULL DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_product (product_id),
        CONSTRAINT fk_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
      ) ENGINE=InnoDB;
    `);

    const raw = fs.readFileSync('./data/products.json', 'utf8');
    const source = JSON.parse(raw);

    const valid = [];
    const invalid = [];

    for (const item of source) {
      const p = normalizeProduct(item);
      const probs = validate(p);
      if (probs.length) invalid.push({ original: item, problems: probs });
      else valid.push(p);
    }

    if (invalid.length) {
      console.warn(`Skipped ${invalid.length} invalid product(s). Example(s):`);
      invalid.slice(0,5).forEach((it, i) => {
        console.warn(`${i+1}) id=${it.original.id} title=${it.original.title || it.original.name} problems=${it.problems.join(', ')}`);
      });
    }

    if (valid.length === 0) {
      console.log('No valid products to insert. Fix data/products.json and retry.');
      process.exit(1);
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      for (const p of valid) {
        await conn.query(
          `INSERT INTO products (id, name, description, price, image, stock)
           VALUES (?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), price=VALUES(price), image=VALUES(image), stock=VALUES(stock)`,
          [p.id, p.name, p.description, p.price, p.image, p.stock]
        );
      }
      await conn.commit();
      console.log(`Seeded ${valid.length} product(s). Skipped ${invalid.length}.`);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    await pool.end();
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err.message || err);
    process.exit(1);
  }
})();
