const pool = require('../db');

module.exports = async (req, res) => {
  console.log('[DELETE handler] incoming', req.method, req.url);

  const parts = req.url.split('/');
  const id = parseInt(parts[3], 10);

  if (!req.url.startsWith('/api/cart/') || isNaN(id)) {
    res.writeHead(400, {"Content-Type":"application/json"});
    res.end(JSON.stringify({ title: "Validation failed", message: "Cart id is not valid" }));
    return;
  }

  try {
    const conn = await pool.getConnection();
    try {
      const [result] = await conn.query('DELETE FROM cart WHERE id = ?', [id]);
      if (result.affectedRows === 0) {
        res.writeHead(404, {"Content-Type":"application/json"});
        res.end(JSON.stringify({ title: "Not found", message: "Cart item not found" }));
        return;
      }
      res.writeHead(200, {"Content-Type":"application/json"});
      res.end(JSON.stringify({ id, deleted: true }));
    } finally {
      conn.release();
    }
  } catch (err) {
    console.error('[DELETE handler] DB error', err && err.message);
    res.writeHead(500, {"Content-Type":"application/json"});
    res.end(JSON.stringify({ title: "Server error", error: err && err.message }));
  }
};
