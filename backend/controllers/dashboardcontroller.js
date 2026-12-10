const pool = require("../config/db");

const getDashboard = async (req, res) => {
    try {

        const userId = req.user.id;

        const user = await pool.query(
            "SELECT fullname,email,created_at FROM users WHERE id=$1",
            [userId]
        );

        res.json({
            success: true,
            user: user.rows[0]
        });

    } catch (err) {

        console.log(err);

        res.status(500).json({
            success:false,
            message:"Server Error"
        });

    }
};

module.exports = {
    getDashboard
};