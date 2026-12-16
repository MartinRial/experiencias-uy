import { verifyToken } from "../services/session-service.mjs";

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
        const decoded = verifyToken(token);
        
        if (typeof decoded.id !== "string" || !/^[a-f0-9]{24}$/.test(decoded.id) || !decoded.email || !["creator", "user"].includes(decoded.role)) {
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
