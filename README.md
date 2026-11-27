# Digital Heroes – Backend

Digital Heroes is a backend API for a web-to-print platform. It provides APIs for user authentication, product management, pricing calculation, design management, orders, payments, production tracking, proofs, invoices, notifications, and website content management.

## Tech Stack

- Node.js
- Express.js
- MongoDB
- Mongoose
- JSON Web Token (JWT)
- bcrypt
- Multer
- CORS
- Helmet

## Project Structure

```text
backend/
├── config/
│   └── db.js
├── controllers/
│   ├── authController.js
│   ├── designController.js
│   ├── invoiceController.js
│   ├── notificationController.js
│   ├── orderController.js
│   ├── paymentController.js
│   ├── pricingController.js
│   ├── productController.js
│   ├── productionController.js
│   ├── proofController.js
│   ├── reportController.js
│   ├── siteContentController.js
│   └── userController.js
├── middleware/
│   ├── authenticate.js
│   ├── authorize.js
│   ├── errorHandler.js
│   └── upload.js
├── models/
├── routes/
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
└── server.js
```

## Features

- User registration and login
- JWT-based authentication
- Role-based authorization
- Product management
- Dynamic pricing calculation
- Design management
- Order management
- Payment management and mock payment flow
- Production tracking
- Proof management
- Invoice management
- Notification management
- Website content management
- Admin dashboard reports

## Installation

Clone the repository:

```bash
git clone https://github.com/swati0520/digital-heroes-backend.git
```

Navigate to the backend directory:

```bash
cd digital-heroes-backend
```

Install dependencies:

```bash
npm install
```

## Environment Variables

Create a `.env` file in the backend root directory.

Configure the variables according to `.env.example`:

```env
PORT=5000
NODE_ENV=development
MONGO_URI=your_mongodb_atlas_connection_string
JWT_SECRET=your_jwt_secret
CLIENT_URL=http://localhost:5173
```

**Important:** These are example variable names. Verify them against the actual backend source code and `.env.example` before using them. Never commit your real `.env` file to GitHub.

## Run Locally

Start the development server:

```bash
npm run dev
```

Start the production server:

```bash
npm start
```

The API will run on the configured backend port.

## API Base URL

Local development:

```text
http://localhost:5000/api
```

## API Routes

| Module | Base Route | Purpose |
|---|---|---|
| Auth | `/api/auth` | Registration, login, logout, profile |
| Users | `/api/users` | User management |
| Products | `/api/products` | Product management |
| Pricing | `/api/pricing` | Pricing calculation |
| Designs | `/api/designs` | Design management |
| Orders | `/api/orders` | Order management |
| Payments | `/api/payments` | Payment management |
| Production | `/api/production` | Production tracking |
| Proofs | `/api/proofs` | Proof management |
| Invoices | `/api/invoices` | Invoice management |
| Notifications | `/api/notifications` | Notification management |
| Site Content | `/api/site-content` | Website content management |
| Reports | `/api/reports` | Admin reports |

## Authentication

Protected APIs require a JWT access token.

Include the token in the request header:

```http
Authorization: Bearer YOUR_JWT_TOKEN
```

Role-based access is handled through authentication and authorization middleware.

## Database

The project uses MongoDB with Mongoose.

For deployment, configure a MongoDB Atlas connection string through the environment variables.

## Deployment

The backend is configured for deployment as a Node.js Web Service on Render.

General deployment configuration:

- Repository: `digital-heroes-backend`
- Branch: `main`
- Build Command: `npm install`
- Start Command: `npm start`
- Root Directory: Leave blank

Add the required environment variables in the Render dashboard before deployment.

## Error Handling

The backend uses centralized error-handling middleware to manage API errors and responses.

## Security

- Environment variables for sensitive configuration
- JWT-based authentication
- Role-based authorization
- Password hashing
- CORS configuration
- Helmet security middleware

## Repository

GitHub: https://github.com/swati0520/digital-heroes-backend

---

**Digital Heroes Backend**