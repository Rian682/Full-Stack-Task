const pool = require('../db');
const parseJSONBody = require('../parse-body');

module.exports = async (req, res) => {
  console.log('[PATCH handler] incoming', req.method, req.url);

  const parts = req.url.split('/');
  const id = parseInt(parts[3], 10);

  if (isNaN(id) || !req.url.startsWith('/api/cart/')) {
    res.writeHead(400, {"Content-Type":"application/json"});
    res.end(JSON.stringify({ title: "Validation failed", message: "Cart id is not valid" }));
    return;
  }

  try {
    const body = await parseJSONBody(req);
    
    let setQuantity = null;
    let delta = null;

    if (typeof body.quantity !== 'undefined' && (typeof body.op === 'undefined')) {
      setQuantity = parseInt(body.quantity, 10);
      if (Number.isNaN(setQuantity)) {
        res.writeHead(400, {"Content-Type":"application/json"});
        res.end(JSON.stringify({ title: "Validation failed", message: "Invalid quantity" }));
        return;
      }
    } else if (body && body.op) {
      const q = typeof body.quantity !== 'undefined' ? parseInt(body.quantity, 10) : 1;
      if (Number.isNaN(q) || q < 0) {
        res.writeHead(400, {"Content-Type":"application/json"});
        res.end(JSON.stringify({ title: "Validation failed", message: "Invalid quantity for op" }));
        return;
      }
      delta = body.op === 'inc' ? q : (body.op === 'dec' ? -q : null);
      if (delta === null) {
        res.writeHead(400, {"Content-Type":"application/json"});
        res.end(JSON.stringify({ title: "Validation failed", message: "Invalid op (use inc or dec)" }));
        return;
      }
    } else {
      res.writeHead(400, {"Content-Type":"application/json"});
      res.end(JSON.stringify({ title: "Validation failed", message: "Nothing to update" }));
      return;
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [rows] = await conn.query('SELECT id, product_id, quantity FROM cart WHERE id = ? FOR UPDATE', [id]);
      if (rows.length === 0) {
        await conn.rollback();
        res.writeHead(404, {"Content-Type":"application/json"});
        res.end(JSON.stringify({ title: "Not found", message: "Cart item not found" }));
        return;
      }

      const row = rows[0];
      let newQty = row.quantity;

      if (setQuantity !== null) newQty = setQuantity;
      else if (delta !== null) newQty = row.quantity + delta;

      if (newQty <= 0) {
        await conn.query('DELETE FROM cart WHERE id = ?', [id]);
        await conn.commit();
        res.writeHead(200, {"Content-Type":"application/json"});
        res.end(JSON.stringify({ id, deleted: true, prev_quantity: row.quantity }));
        return;
      }

      await conn.query('UPDATE cart SET quantity = ? WHERE id = ?', [newQty, id]);
      const [updated] = await conn.query(
        `SELECT c.id as cart_id, c.product_id, c.quantity, p.name, p.price, p.image
         FROM cart c JOIN products p ON p.id = c.product_id WHERE c.id = ?`, [id]
      );
      await conn.commit();
      res.writeHead(200, {"Content-Type":"application/json"});
      res.end(JSON.stringify(updated[0] || { id, product_id: row.product_id, quantity: newQty }));
    } catch (err) {
      await conn.rollback();
      console.error('[PATCH handler] DB error', err && err.message);
      res.writeHead(500, {"Content-Type":"application/json"});
      res.end(JSON.stringify({ title: "Server error", error: err && err.message }));
    } finally {
      conn.release();
    }
  } catch (err) {
    console.error('[PATCH handler] Body parse / other error', err && err.message);
    res.writeHead(400, {"Content-Type":"application/json"});
    res.end(JSON.stringify({ title: "Bad Request", message: err && err.message }));
  }
};
