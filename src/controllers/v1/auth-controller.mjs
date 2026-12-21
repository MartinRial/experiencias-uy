import bcrypt from "bcrypt";
import userRepository from "../../repositories/user-repository.mjs";
import { createSession } from "../../services/session-service.mjs";
import { createError } from "../../error/error-utils.mjs";

export async function signup(req, res) {
    const { name, email, password, role } = req.body;
    if (await userRepository.findUserByEmail(email)) {
        throw createError("Email ya registrado", 400);
    }
    const user = await userRepository.create({
        name, email, role, password: await bcrypt.hash(password, 10)
    });
    res.status(201).json({ success: true, ...createSession(user) });
}

export async function login(req, res) {
    const { email, password } = req.body;
    const user = await userRepository.findUserByEmail(email);
    // Mantener un coste de bcrypt similar aunque el correo no esté registrado.
    if (!user) await bcrypt.hash(password, 10);
    if (!user || !(await bcrypt.compare(password, user.password))) {
        throw createError("Correo o contraseña incorrectos", 401);
    }
    res.json({ success: true, ...createSession(user) });
}
