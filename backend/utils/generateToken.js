const jwt = require("jsonwebtoken");

const generateToken = (user) => {

    if (!process.env.JWT_SECRET) {
        throw new Error("JWT_SECRET is missing in .env file");
    }

    const token = jwt.sign(
        {
            userId: user.id,
            role: user.role,
            branchId: user.branchId || null
        },
        process.env.JWT_SECRET,
        {
            expiresIn: "8h"
        }
    );

    return token;
};

module.exports = generateToken;