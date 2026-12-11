import "dotenv/config";
import express from "express";
import http from "http";
import cors from "cors";
import mongoose from "mongoose";
import { Server } from "socket.io";
import noteRoutes from "./routes/noteRoutes.js";

const app = express();
const server = http.createServer(app);
const port = process.env.PORT || 3001;
const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";

app.use(cors({ origin: clientUrl }));
app.use(express.json({ limit: "1mb" }));

const io = new Server(server, {
  cors: { origin: clientUrl, methods: ["GET", "POST", "PUT", "DELETE"] }
});
app.set("io", io);

app.get("/", (_req, res) => res.send("NoteNest API is running."));
app.get("/health", (_req, res) => {
  res.json({ status: "ok", database: mongoose.connection.readyState === 1 ? "connected" : "disconnected" });
});
app.use("/api/notes", noteRoutes);

async function start() {
  if (!process.env.MONGO_URI) {
    console.error("Missing MONGO_URI. Copy .env.example to .env and add your MongoDB connection string.");
    process.exit(1);
  }
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB connected.");
    server.listen(port, () => console.log(`NoteNest API listening on http://localhost:${port}`));
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  }
}

io.on("connection", (socket) => {
  console.log("A browser connected for live updates:", socket.id);
});

start();
