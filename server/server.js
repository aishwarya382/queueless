import http from "http";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";
import { connectDB } from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import orgRoutes from "./routes/orgRoutes.js";
import queueRoutes from "./routes/queueRoutes.js";
import tokenRoutes from "./routes/tokenRoutes.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { initSocket } from "./socket.js";
import { startLeaveAlertScheduler } from "./jobs/leaveAlertScheduler.js";

dotenv.config();

const app = express();
const httpServer = http.createServer(app);

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim());

app.use(helmet());
app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "QLess API is running" });
});

app.use("/api/auth", authRoutes);
app.use("/api", orgRoutes);
app.use("/api/queues", queueRoutes);
app.use("/api/tokens", tokenRoutes);

app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

app.use(errorHandler);

if (process.env.NODE_ENV !== "test") {
  initSocket(httpServer);
  const PORT = process.env.PORT || 5000;
  connectDB().then(() => {
    startLeaveAlertScheduler();
    httpServer.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  });
}

export { app, httpServer };
export default app;
