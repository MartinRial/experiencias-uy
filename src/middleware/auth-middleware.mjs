import jwt from "jsonwebtoken";

const SECRET = process.env.JWT_SECRET;

export const authMiddleware = (req, res, next) => {
    
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            success: false,
            message: "Token requerido"
        });
    }

    const token = authHeader.substring(7);
    
    try {
        const decoded = jwt.verify(token, SECRET);
        
        if (typeof decoded.id !== "string" || !/^[a-f0-9]{24}$/.test(decoded.id) || !decoded.email || !decoded.role) {
            return res.status(401).json({
                success: false,
                message: "Token inválido - campos requeridos faltantes"
            });
        }
        
        req.user = decoded;
        next();
        
    } catch (error) {
        
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({
                success: false,
                message: "Token expirado"
            });
        }
        
        return res.status(401).json({
            success: false,
            message: "Token inválido"
        });
    }
};

export default authMiddleware;