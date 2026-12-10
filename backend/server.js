require("dotenv").config();

const express = require("express");
const cors = require("cors");

const app = express();

// =======================
// Middleware
// =======================

app.use(cors({
    origin: process.env.FRONTEND_URL,
    credentials: true
}));

app.use(express.json());

// =======================
// Routes
// =======================

const authRoutes = require("./routes/authRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");

// =======================
// API Routes
// =======================

app.use("/api/auth", authRoutes);
app.use("/api/dashboard", dashboardRoutes);

// =======================
// Health Check
// =======================

app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "🚀 VeriSight AI Backend Running"
    });
});

app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        message: "Backend Healthy"
    });
});

// =======================
// Start Server
// =======================

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`🚀 VeriSight AI server running on port ${PORT}`);
});