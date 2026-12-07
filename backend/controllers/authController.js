const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const crypto = require("crypto");
const pool = require("../db");

// ===============================
// REGISTER USER
// ===============================
const registerUser = async (req, res) => {
    try {
        const { fullname, email, password } = req.body;

        const userExists = await pool.query(
            "SELECT * FROM users WHERE email = $1",
            [email]
        );

        if (userExists.rows.length > 0) {
            return res.status(400).json({
                success: false,
                message: "Email already exists"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = await pool.query(
            `INSERT INTO users (fullname,email,password)
             VALUES($1,$2,$3)
             RETURNING id,fullname,email`,
            [fullname, email, hashedPassword]
        );

        res.status(201).json({
            success: true,
            message: "User registered successfully",
            user: newUser.rows[0]
        });

    } catch (error) {

        console.error(error);

        res.status(500).json({
            success: false,
            message: "Server Error"
        });

    }
};

// ===============================
// LOGIN USER
// ===============================
const loginUser = async (req, res) => {

    try {

        const { email, password } = req.body;

        const result = await pool.query(
            "SELECT * FROM users WHERE email=$1",
            [email]
        );

        if (result.rows.length === 0) {

            return res.status(400).json({
                success: false,
                message: "Invalid email or password"
            });

        }

        const user = result.rows[0];

        const validPassword = await bcrypt.compare(
            password,
            user.password
        );

        if (!validPassword) {

            return res.status(400).json({
                success: false,
                message: "Invalid email or password"
            });

        }

        const token = jwt.sign(
            {
                id: user.id,
                email: user.email
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "7d"
            }
        );

        res.json({
            success: true,
            message: "Login successful",
            token,
            user: {
                id: user.id,
                fullname: user.fullname,
                email: user.email
            }
        });

    } catch (error) {

        console.error(error);

        res.status(500).json({
            success: false,
            message: "Server Error"
        });

    }

};

// ===============================
// FORGOT PASSWORD
// ===============================
const forgotPassword = async (req, res) => {

    try {

        const { email } = req.body;

        const result = await pool.query(
            "SELECT * FROM users WHERE email=$1",
            [email]
        );

        if (result.rows.length === 0) {

            return res.status(404).json({
                success: false,
                message: "Email not found"
            });

        }

        const resetToken = crypto.randomBytes(32).toString("hex");

        const expiry = new Date(Date.now() + 60 * 60 * 1000);

        await pool.query(
            `UPDATE users
             SET reset_token=$1,
                 reset_token_expiry=$2
             WHERE email=$3`,
            [resetToken, expiry, email]
        );

        console.log("======================================");
        console.log("PASSWORD RESET TOKEN");
        console.log(resetToken);
        console.log("======================================");

        res.status(200).json({
            success: true,
            message: "Password reset link generated.",
            resetToken
        });

    } catch (error) {

        console.error(error);

        res.status(500).json({
            success: false,
            message: "Server Error"
        });

    }

};

// ===============================
// RESET PASSWORD
// ===============================
const resetPassword = async (req, res) => {

    try {

        const { token, password } = req.body;

        const result = await pool.query(
            `SELECT *
             FROM users
             WHERE reset_token=$1
             AND reset_token_expiry > NOW()`,
            [token]
        );

        if (result.rows.length === 0) {

            return res.status(400).json({
                success: false,
                message: "Invalid or expired token"
            });

        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await pool.query(
            `UPDATE users
             SET password=$1,
                 reset_token=NULL,
                 reset_token_expiry=NULL
             WHERE reset_token=$2`,
            [hashedPassword, token]
        );

        res.status(200).json({
            success: true,
            message: "Password reset successful"
        });

    } catch (error) {

        console.error(error);

        res.status(500).json({
            success: false,
            message: "Server Error"
        });

    }

};

module.exports = {
    registerUser,
    loginUser,
    forgotPassword,
    resetPassword
};