const pool = require('../db');
const parseJSONBody = require('../parse-body');

module.exports = async (req, res) => {
  console.log('[POST handler] incoming', req.method, req.url);

  if (req.url !== '/api/cart') {
    res.writeHead(404, {"Content-Type":"application/json"});
    res.end(JSON.stringify({ title: "Not found", message: "Route not found" }));
    console.log('[POST handler] 404 route');
    return;
  }

  try {
    console.log('[POST handler] waiting for body parse...');
    const body = await parseJSONBody(req);
    console.log('[POST handler] body parsed ->', body);

    const product_id = parseInt(body.product_id, 10);
    const quantity = parseInt(body.quantity || 1, 10);

    if (Number.isNaN(product_id) || Number.isNaN(quantity) || quantity <= 0) {
      console.log('[POST handler] validation failed', { product_id, quantity });
      res.writeHead(400, {"Content-Type":"application/json"});
      res.end(JSON.stringify({ title: "Validation failed", message: "Invalid product_id or quantity" }));
      return;
    }

    const conn = await pool.getConnection();
    try {
      console.log('[POST handler] DB transaction begin');
      await conn.beginTransaction();

      const [pRows] = await conn.query('SELECT id FROM products WHERE id = ? FOR UPDATE', [product_id]);
      if (pRows.length === 0) {
        await conn.rollback();
        console.log('[POST handler] product not found', product_id);
        res.writeHead(404, {"Content-Type":"application/json"});
        res.end(JSON.stringify({ title: "Not found", message: "Product not found" }));
        return;
      }

      const [cRows] = await conn.query('SELECT id, quantity FROM cart WHERE product_id = ? FOR UPDATE', [product_id]);

      if (cRows.length === 0) {
        const [ins] = await conn.query('INSERT INTO cart (product_id, quantity) VALUES (?, ?)', [product_id, quantity]);
        await conn.commit();
        console.log('[POST handler] inserted cart id=', ins.insertId);
        res.writeHead(201, {"Content-Type":"application/json"});
        res.end(JSON.stringify({ id: ins.insertId, product_id, quantity }));
        return;
      } else {
        const newQty = cRows[0].quantity + quantity;
        await conn.query('UPDATE cart SET quantity = ? WHERE id = ?', [newQty, cRows[0].id]);
        await conn.commit();
        console.log('[POST handler] updated cart id=', cRows[0].id, 'newQty=', newQty);
        res.writeHead(200, {"Content-Type":"application/json"});
        res.end(JSON.stringify({ id: cRows[0].id, product_id, quantity: newQty }));
        return;
      }
    } catch (err) {
      await conn.rollback();
      console.error('[POST handler] DB error', err && err.message);
      res.writeHead(500, {"Content-Type":"application/json"});
      res.end(JSON.stringify({ title: "Server error", error: err && err.message }));
    } finally {
      conn.release();
    }
  } catch (err) {
    console.error('[POST handler] Body parse / other error', err && err.message);
    res.writeHead(400, {"Content-Type":"application/json"});
    res.end(JSON.stringify({ title: "Bad Request", message: err && err.message }));
  }
};
