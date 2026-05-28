require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");

const app = express();
const PORT = process.env.PORT || 5000;

// Security
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: "*" }));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan("dev"));

// Health check - most important
app.get("/", (req, res) => {
  res.json({
    success: true,
    app: "SangamSutra Backend",
    version: "1.0.0",
    status: "Running ✅",
    website: "https://sangamsutra.com",
    owner: "Mithlesh Pal, Nowrozabad, Umaria MP",
    firebase: "sangamsutra-e0924",
    timestamp: new Date().toISOString(),
  });
});

app.get("/health", (req, res) => {
  res.json({ status: "ok", uptime: process.uptime() });
});

// Routes
try {
  app.use("/api/auth",     require("./routes/auth"));
  app.use("/api/users",    require("./routes/users"));
  app.use("/api/payments", require("./routes/payments"));
  app.use("/api/admin",    require("./routes/admin"));
  console.log("✅ All routes loaded");
} catch(e) {
  console.error("Route loading error:", e.message);
}

// 404
app.use("*", (req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.message);
  res.status(500).json({ success: false, message: "Server error" });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log("===========================================");
  console.log("  SangamSutra Backend Running!");
  console.log("  Port:", PORT);
  console.log("  URL: http://localhost:" + PORT);
  console.log("  Site: sangamsutra.com");
  console.log("===========================================");
});

module.exports = app;
