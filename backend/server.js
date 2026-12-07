const express = require("express");
const cors = require("cors");
const pool = require("./db"); // Import database connection
require("dotenv").config();

const authRoutes = require("./routes/authRoutes");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);

// Test Database Connection
app.get("/test-db", async (req, res) => {
    try {
        const result = await pool.query("SELECT NOW()");
        res.json({
            success: true,
            message: "Connected to PostgreSQL!",
            time: result.rows[0].now,
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({
            success: false,
            error: err.message,
        });
    }
});

// Home Route
app.get("/", (req, res) => {
    res.send("🚀 VeriSight Backend is Running...");
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`✅ Server running on http://localhost:${PORT}`);
});

app.get("/db-info", async (req, res) => {
    const result = await pool.query(
        "SELECT current_database(), current_schema()"
    );

    res.json(result.rows[0]);
});

pool.query("SELECT current_database()", (err, result) => {
    if (err) {
        console.log(err);
    } else {
        console.log("Connected Database:", result.rows[0].current_database);
    }
});