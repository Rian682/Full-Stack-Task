module.exports = (req, res) => {
    let baseUrl = req.url.substring(0, req.url.lastIndexOf("/"));
    
    let id = parseInt(req.url.split("/")[3]);
    
    
    if (req.url === "/api/products") {
        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json");
        res.write(JSON.stringify(req.products));
        res.end();

    } else if (req.url === '/api/cart') {
        const pool = require('../db');
        pool.query(
          `SELECT c.id AS cart_id, c.product_id, c.quantity, p.name, p.price, p.image
           FROM cart c
           JOIN products p ON p.id = c.product_id`
        ).then(([rows]) => {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(rows));
        }).catch(err => {
          console.error('GET /api/cart error', err);
          res.writeHead(500, {'Content-Type':'application/json'});
          res.end(JSON.stringify({ title: 'Server error' }));
        });
      
    
    } else if (isNaN(id)){
        res.writeHead(400, {"Content-Type": "application/json"});
        res.end(JSON.stringify({ title: "Validation failed", message: "UUID is not valid" }));
    
    } else if(baseUrl === "/api/products" && !isNaN(id)) {
        res.setHeader("Content-Type", "application/json");

        let filteredProduct = req.products.filter((product) => {
            return product.id === id;
        });

        if(filteredProduct.length > 0) {
            res.statusCode = 200;
            res.write(JSON.stringify(filteredProduct));
            res.end();
        } else {
            res.writeHead(404, {"Content-Type": "application/json"});
            res.end(JSON.stringify({ title: "Not found", message: "Product not found"}));
        }

        
    } else {
        res.writeHead(404, {"Content-Type": "application/json"});
        res.end(JSON.stringify({ title: "Not found", message: "Route not found" }));
    }
};