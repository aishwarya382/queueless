# QLess — Virtual Queue System for College Counters

## The Problem
During fee deadlines, exam form submissions, and no-dues clearance, students end up standing in crowded hallways outside college counters for 30 to 60 minutes without knowing how fast the line is moving. Staff also have no easy way to manage no-shows or estimate wait times.

QLess solves this by replacing physical lines with digital tokens. Students scan a QR code or pick a counter on their phone, see their live queue position and wait time, and walk up only when their turn is near.

## Features
- **Role-based accounts:** Separate student and staff accounts using JWT authentication and bcrypt password hashing.
- **Browse & join counters:** Students can search open counters, check how many people are waiting, and grab a token number.
- **Atomic token numbers:** Uses MongoDB `$inc` with `findOneAndUpdate` so two students joining at the exact same second never receive the same token number.
- **Live ticket tracking:** Auto-refreshes every 5 seconds, shifts card color (slate -> amber when 2 or fewer ahead -> green on your turn), shows a progress bar, and sends a browser notification when your turn is close.
- **Staff dashboard & counter control:** Staff can create/edit counters, open or close queues, call the next student, skip no-shows, and track today's served count and average wait time.
- **TV Display Screen:** Dedicated `/display/:queueId` screen showing the current token number and a scannable QR code linking directly to the queue's join page.

## Tech Stack
- **Backend:** Node.js, Express, MongoDB + Mongoose, bcryptjs, jsonwebtoken, dotenv, cors, nodemon
- **Frontend:** React (Vite), react-router-dom, axios, Tailwind CSS, lucide-react, react-hot-toast, qrcode.react

## Folder Structure
```text
qless/
  server/
    config/db.js
    models/User.js, Queue.js, Token.js
    middleware/auth.js, requireRole.js, errorHandler.js
    controllers/authController.js, queueController.js, tokenController.js
    routes/authRoutes.js, queueRoutes.js, tokenRoutes.js
    server.js
    .env.example
    package.json
  client/
    src/
      api/axios.js
      context/AuthContext.jsx
      components/Navbar.jsx, QueueCard.jsx, TicketCard.jsx, ProtectedRoute.jsx, Loader.jsx
      pages/Landing.jsx, Login.jsx, Register.jsx, BrowseQueues.jsx, QueueDetail.jsx,
            LiveTicket.jsx, MyTickets.jsx, StaffDashboard.jsx, CounterControl.jsx,
            DisplayScreen.jsx, NotFound.jsx
      App.jsx, main.jsx, index.css
    package.json
  .gitignore
  README.md
```

## Setup Steps

### 1. Set up MongoDB (Atlas or Local)
If you are using **MongoDB Atlas** (free tier):
1. Create a cluster on MongoDB Atlas and add a database user.
2. Allow network access (or your current IP) in Atlas Network Access.
3. Copy your connection string (`mongodb+srv://...`).

If you have MongoDB installed locally, you can use `mongodb://127.0.0.1:27017/qless`.

### 2. Configure the Server
```bash
cd server
npm install
cp .env.example .env
```
Open `server/.env` and update `MONGO_URI` and `JWT_SECRET`:
```env
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_secret_key_here
PORT=5000
CLIENT_URL=http://localhost:5173
```

### 3. Run Both Apps
In one terminal (backend):
```bash
cd server
npm run dev
```

In a second terminal (frontend):
```bash
cd client
npm install
npm run dev
```
Then open `http://localhost:5173` in your browser and register a **Counter Staff** account to create queues or a **Student** account to join them.

## What I Learned
- Why atomic updates like `$inc` inside `findOneAndUpdate` matter in real-world concurrency, instead of reading `lastIssued` in JavaScript and saving `lastIssued + 1`.
- How to structure an Express API cleanly into models, middleware, controllers, and routes with centralized error handling.
- How JWT authentication works end-to-end with Axios request/response interceptors and React Context.
- Managing polling safely in React using `setInterval` inside `useEffect` with proper cleanup on unmount.
