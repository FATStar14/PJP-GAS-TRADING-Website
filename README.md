# PJP Gas Trading

This is a full-stack website for advertising the business and managing LPG orders for PJP Gas Trading. It provides a customer-facing storefront, shopping cart, customer accounts, order tracking, and a staff/admin dashboard for inventory and order management.

## Features

### Customer
- Browse LPG cylinders and accessories.
- View live prices, stock status, and shop open/closed status.
- Add products to a browser-based shopping cart.
- Sign up and log in with a bcrypt-hashed password.
- Place delivery or pick-up orders.
- Track order details and profile information.
- Update customer name, mobile number, and email.

### Staff and Admin
- Sign in through the authorized staff login.
- Open or close the shop.
- Increase or decrease product quantities.
- Update product prices.
- View customer orders and order items.
- Update order status and delivery status.

## Technology Stack

- **Frontend:** HTML, CSS, JavaScript, Bootstrap 5
- **Backend:** Node.js, Express
- **Database:** MySQL
- **Database Driver:** mysql2
- **Password Security:** bcrypt
- **Environment Configuration:** dotenv

## Project Structure

```text
.
|-- gasser.js                 # Express server and API routes
|-- db.js                     # MySQL connection pool
|-- PJP_GAS_TRADING.sql       # Database schema, views, procedures, and seed data
|-- package.json
|-- .env                      # Local environment variables
`-- public/
    |-- index.html            # Landing page
    |-- shop.html             # Product catalog
    |-- contact.html          # Contact numbers and emergency hotlines
    |-- cart.html             # Cart and checkout
    |-- login.html            # Customer login
    |-- Signup.html           # Customer signup
    |-- myprofile.html        # Customer profile and orders
    |-- admin.html            # Staff/admin login
    |-- stock-management.html # Inventory and shop-status management
    |-- orders-admin.html     # Order management
    |-- js/                  # Frontend JavaScript
    |-- assets/              # Product images and branding
    |-- style.css
    `-- style-shop.css
```

## Prerequisites

- Node.js 18 or newer
- npm
- MySQL 8 or compatible
- A modern web browser

## Installation

1. Open a terminal in the project directory.

2. Install the Node.js dependencies:

   ```bash
   npm install
   ```

3. Import the database schema and seed data:

   ```bash
   mysql -u root -p < "PJP_GAS_TRADING.sql"
   ```

   If MySQL is not available directly in your terminal, run the script through MySQL Workbench or the MySQL command-line client.

4. Create or update the `.env` file in the project root:

   ```env
   PORT=3000
   DB_HOST=127.0.0.1
   DB_USER=root
   DB_PASSWORD=your_mysql_password
   DB_NAME=pjp_gas_trading
   ```

   Do not commit real database passwords or other secrets to source control.

## Running the Application

Start the Express server:

```bash
node gasser.js
```

Then open:

- Storefront: http://localhost:3000/index.html
- Shop: http://localhost:3000/shop.html
- Customer login: http://localhost:3000/login.html
- Staff/admin login: http://localhost:3000/admin.html

The server uses port `3000` by default. You can change it with the `PORT` variable in `.env`.

## Main Pages

| Page | Purpose |
| --- | --- |
| `index.html` | Landing page and business information |
| `about.html` | About PJP Gas Trading |
| `products-and-services.html` | Product and service overview |
| `shop.html` | Live catalog and add-to-cart actions |
| `cart.html` | Cart review and checkout |
| `login.html` | Customer authentication |
| `Signup.html` | Customer registration |
| `myprofile.html` | Customer details and order history |
| `admin.html` | Staff/admin authentication |
| `stock-management.html` | Inventory, price, and shop-status management |
| `orders-admin.html` | Order and delivery status management |

## API Overview

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/products` | List products and the shop status |
| `POST` | `/api/auth/signup` | Register a customer |
| `POST` | `/api/auth/login` | Log in a customer |
| `POST` | `/api/admin/login` | Log in an authorized staff member |
| `POST` | `/api/orders` | Create a delivery or pick-up order |
| `GET` | `/api/orders/:refNum` | Retrieve an order confirmation |
| `PUT` | `/api/admin/stock` | Update shop status, prices, and stock |
| `GET` | `/api/admin/orders` | List orders for the admin dashboard |
| `PATCH` | `/api/admin/orders/:refNum/status` | Update order or delivery status |
| `GET` | `/api/customers/:custId/profile` | Retrieve customer and order profile |
| `PUT` | `/api/customers/:custId` | Update customer information |

## Database

`PJP_GAS_TRADING.sql` creates the `pjp_gas_trading` database with:

- Customer, staff, product, order, order-item, and delivery tables
- Readable database views
- Stored procedures for customer and delivery updates
- Store status and numeric stock support
- Sample seed records

Live inventory changes are committed in MySQL, and the storefront reads the current data from `/api/products`.

## Development Notes

- Cart contents are stored in browser `localStorage`.
- Customer and staff session details are stored in browser storage after login.
- Mobile numbers are normalized to `09XX-XXX-XXXX`.
- Customer passwords and staff passwords are hashed with bcrypt.
- Order creation uses a MySQL transaction and updates stock quantities atomically.
- Parameterized SQL queries are used for database operations.

## Testing

No automated test suite is currently configured. Before deployment, manually verify:

1. Customer signup and login.
2. Adding products and placing both pick-up and delivery orders.
3. Stock quantity changes after checkout.
4. Shop open/closed behavior.
5. Admin stock, price, and order-status updates.
6. Customer profile updates.

MADE BY GROUP 5 of 2ITD
University of Santo Tomas
College of Information and Computing Sciences

Members:
Bautista, France
Correa, Guian Raphael
Dural, Giorgio
San Pablo, Patrick Joseph
Yaneza, Izaiah Drake

**This README file was created using Microsoft Copilot AI.
