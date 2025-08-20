# Full-Stack Task Backend

This is the backend API for the Full-Stack assessment task.  
Built with Node.js and Express, using a local JSON file as a mock database.

## Features
- Get all products
- Get a single product by ID
- Add products to cart
- Update product quantity in cart
- Delete a product from cart

## Project Structure
data/                -> Mock database folder (JSON files)
server.js            -> Main Express server (entry point)
index.js (optional)  -> Alternate entry point if you used it
package.json         -> Project dependencies and scripts
package-lock.json    -> Exact dependency versions (optional but recommended)
.gitignore           -> Files and folders to ignore
README.md            -> Project documentation

## Setup Instructions
1. Download or clone this repository.
2. Open the project folder in your code editor.
3. Run `npm install` to install dependencies (this recreates node_modules).
4. Start the server using `npm start`.
5. The backend will run at: http://localhost:3000

## Notes
- All backend data is stored locally in the `data/` folder as JSON.
- Cart operations:
  - **PATCH** request is used to increase or decrease quantity.
  - **DELETE** request removes the entire product from the cart.
