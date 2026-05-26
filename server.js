// ╔═══════════════════════════════════════════════════════════╗
// ║         SANGAMSUTRA BACKEND SERVER                        ║
// ║         Sacred Thread of Union — sangamsutra.com          ║
// ║         Owner: Mithlesh Pal, Nowrozabad, Umaria MP        ║
// ╚═══════════════════════════════════════════════════════════╝
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");

const app = express();
const PORT = process.env.PORT || 5000;

// ── SECURITY MIDDLEWARE ───────────────────────────────────────
app.use(helmet());
app.use(cors({
  origin: [
    "https://sangamsutra.com",
    "https://www.sangamsutra.com",
    "http://localhost:3000",
    "http://localhost:5173",
    /\.netlify\.app$/,
    /\.vercel\.app$/,
  ],
  methods: ["GET","POST","PUT","DELETE"],
  allowedHeaders: ["Content-Type","x-admin-key","Authorization"],
}));

// Rate limiting — 100 requests per 15 min per IP
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { success:false, message:"Too many requests. Try after 15 minutes." }
}));

// ── BASIC MIDDLEWARE ──────────────────────────────────────────
app.use(express.json({ limit:"10mb" }));
app.use(express.urlencoded({ extended:true, limit:"10mb" }));
app.use(morgan("dev"));

// ── HEALTH CHECK ──────────────────────────────────────────────
app.get("/", (req, res) => {
  res.json({
    success: true,
    app: "SangamSutra Backend",
    version: "1.0.0",
    status: "Running",
    website: "https://sangamsutra.com",
    owner: "Mithlesh Pal",
    timestamp: new Date().toISOString(),
    endpoints: {
      auth: "/api/auth",
      users: "/api/users",
      payments: "/api/payments",
      admin: "/api/admin",
    }
  });
});

app.get("/health", (req, res) => {
  res.json({ status:"ok", uptime: process.uptime() });
});

// ── ROUTES ────────────────────────────────────────────────────
app.use("/api/auth",     require("./routes/auth"));
app.use("/api/users",    require("./routes/users"));
app.use("/api/payments", require("./routes/payments"));
app.use("/api/admin",    require("./routes/admin"));

// ── 404 HANDLER ───────────────────────────────────────────────
app.use("*", (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`,
  });
});

// ── ERROR HANDLER ─────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error("Server error:", err.message);
  res.status(500).json({
    success: false,
    message: "Internal server error",
  });
});

// ── START SERVER ──────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════╗
║  🕊️  SangamSutra Backend Running          ║
║  Port: ${PORT}                               ║
║  URL:  http://localhost:${PORT}              ║
║  App:  sangamsutra.com                    ║
╚═══════════════════════════════════════════╝
  `);
});

module.exports = app;
