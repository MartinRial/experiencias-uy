import jwt from "jsonwebtoken";
import userRepository from "../../repositories/user-repository.mjs";
import bcrypt from "bcrypt";
import 'dotenv/config';

const SECRET = process.env.JWT_SECRET;

export async function signup(req, res) {
    try {
        const { name, email, password } = req.body;

        const existing = await userRepository.findUserByEmail(email);
        if (existing) return res.status(400).json({ success: false, message: "Email ya registrado" });

        const hashed = await bcrypt.hash(password, 10);
        const user = await userRepository.create({ name, email, password: hashed });

        const userSaved = {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            plan: user.plan
        };

        // ✅ INCLUIR ROLE EN EL TOKEN
        const token = jwt.sign({ 
            id: userSaved.id, 
            email: userSaved.email,
            role: userSaved.role  // ← AGREGAR ESTA LÍNEA
        }, SECRET, { expiresIn: "1h" });

        res.status(201).json({ 
            success: true,
            token,
            user: userSaved
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
}

export async function login(req, res) {
    try {
        const { email, password } = req.body;
        const user = await userRepository.findUserByEmail(email);
        if (!user) return res.status(400).json({ success: false, message: "Usuario no encontrado" });

        const valid = await bcrypt.compare(password, user.password);
        if (!valid) return res.status(400).json({ success: false, message: "Contraseña incorrecta" });

        const userLogged = {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            plan: user.plan
        };

        // ✅ INCLUIR ROLE EN EL TOKEN
        const token = jwt.sign({ 
            id: userLogged.id, 
            email: userLogged.email,
            role: userLogged.role  // ← AGREGAR ESTA LÍNEA
        }, SECRET, { expiresIn: "1h" });
        
        res.json({ 
            success: true,
            token,
            user: userLogged
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
}