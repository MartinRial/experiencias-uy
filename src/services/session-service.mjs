import jwt from "jsonwebtoken";

const lifetime = "1h";

export function createSession({ _id, name, email, role, plan }) {
    const claims = { id: _id.toString(), email, role, plan };
    const token = jwt.sign(claims, process.env.JWT_SECRET, { algorithm: "HS256", expiresIn: lifetime });
    return { token, user: { ...claims, name } };
}

export function verifyToken(token) {
    return jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"], maxAge: lifetime });
}
