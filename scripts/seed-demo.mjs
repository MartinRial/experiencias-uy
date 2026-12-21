import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { mongoUri } from '../src/config/environment.mjs';
import User from '../src/model/user.mjs';
import Category from '../src/model/category.mjs';
import Experience from '../src/model/experience.mjs';
import Booking from '../src/model/booking.mjs';
import { validateSignup } from '../src/validations/validation-user.mjs';
import { validateCreateExperience } from '../src/validations/validation-experience.mjs';
import { validateCreateBooking } from '../src/validations/validation-booking.mjs';
import { categorias } from './seed-categories.mjs';
import { accounts, catalog } from './demo-catalog.mjs';

const database = 'experienciasuy_demo';
const day = 86400000;

export function demoUri(env) {
    const mode = env.MONGO_DB_IN_USE;
    if (env.DEMO_SEED_CONFIRM !== database || !['LOCAL', 'ATLAS'].includes(mode) ||
        env[`MONGO_${mode}_DB`] !== database) {
        throw new Error('Destino o autorización de demo inválidos');
    }
    if (mode === 'LOCAL' && !['127.0.0.1', 'localhost'].includes(env.MONGO_LOCAL_URL)) {
        throw new Error('El modo LOCAL requiere localhost');
    }
    return mongoUri(env);
}

async function prepareUsers(env) {
    const passwords = accounts.map(({ alias }) => env['DEMO_PASSWORD_' + alias.toUpperCase()]);
    if (passwords.some(p => !p || p.trim().length < 12) || new Set(passwords).size !== accounts.length) {
        throw new Error('Se requieren seis contraseñas diferentes de 12 a 20 caracteres');
    }
    const users = [];
    for (const [i, { alias, name, role, plan }] of accounts.entries()) {
        const data = await validateSignup.validateAsync({
            name, role, email: alias + '@example.invalid', password: passwords[i],
        });
        users.push({ ...data, plan, password: await bcrypt.hash(data.password, 10) });
    }
    return users;
}

function eventDate(now, days, hour) {
    const localDay = new Date(now.getTime() + days * day - 3 * 3600000).toISOString().slice(0, 10);
    return new Date(`${localDay}T${String(hour).padStart(2, '0')}:00:00-03:00`);
}

export async function seedDemo(env) {
    const uri = demoUri(env);
    const profiles = await prepareUsers(env);
    const connection = mongoose.createConnection(uri, { dbName: database, serverSelectionTimeoutMS: 10000 });
    try {
        await connection.asPromise();
        if (connection.db.databaseName !== database) throw new Error('Base de datos no autorizada');

        const receipts = connection.db.collection('demo_seeds');
        const marker = { _id: 'catalog' };
        if (await receipts.findOne(marker)) return false;
        const models = [User, Category, Experience, Booking];
        for (const model of models) {
            if (await connection.db.collection(model.collection.name).findOne({}, { projection: { _id: 1 } })) {
                throw new Error('La base de demostración ya contiene datos sin marca de inicialización');
            }
        }

        const bound = models.map(model => connection.model(model.modelName, model.schema));
        await Promise.all(bound.map(model => model.init()));
        const [Users, Categories, Experiences, Bookings] = bound;
        const now = new Date();
        const createdAt = new Date(now.getTime() - 30 * day);

        return await connection.transaction(async session => {
            // El recibo y todo el catálogo se confirman o se revierten juntos.
            if (await receipts.findOne(marker, { session })) return false;
            await receipts.insertOne({ ...marker, initializedAt: now }, { session });
            const users = await Users.insertMany(profiles.map(user => ({ ...user, createdAt })), { session });
            const categories = await Categories.insertMany(categorias.map(c => ({ ...c, createdAt })), { session });
            const byAlias = new Map(users.map(user => [user.email.split('@')[0], user]));
            const bookings = [];

            for (const row of catalog) {
                const { category, creator, days, hour, imageAsset, confirmed = {}, cancelled = {}, ...fields } = row;
                if (imageAsset !== undefined && !/^[A-Za-z0-9_.-]+\.webp$/.test(imageAsset)) {
                    throw new Error('Referencia de imagen demo inválida');
                }
                const data = await validateCreateExperience.validateAsync({
                    ...fields, category: categories.find(c => c.name === category).id,
                    date: eventDate(now, days, hour).toISOString(), images: [],
                });
                const owner = byAlias.get(creator);
                if (owner.role !== 'creator' || Object.values(confirmed).reduce((a, b) => a + b, 0) > data.capacity) {
                    throw new Error('Creador o capacidad inválidos');
                }
                const published = new Date(now.getTime() - (days < 0 ? 24 : 5) * day);
                const experience = new Experiences({ ...data, creator: owner._id, createdAt: published });
                await experience.save({ session });

                for (const [status, groups] of Object.entries({ confirmed, cancelled })) {
                    for (const [alias, numberOfParticipants] of Object.entries(groups)) {
                        const customer = byAlias.get(alias);
                        if (customer.role !== 'user') throw new Error('Consumidor inválido');
                        await validateCreateBooking.validateAsync({ experienceId: experience.id, numberOfParticipants });
                        const reserved = new Date(published.getTime() + day);
                        bookings.push({
                            user: customer._id, experience: experience._id, status, numberOfParticipants,
                            totalPrice: data.price * numberOfParticipants, createdAt: reserved,
                            updatedAt: status === 'cancelled' ? new Date(reserved.getTime() + day) : reserved,
                        });
                    }
                }
            }
            await Bookings.insertMany(bookings, { session });
            return true;
        }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } });
    } finally {
        await connection.close();
    }
}

if (import.meta.main) {
    try {
        const created = await seedDemo(process.env);
        console.log(created ? 'Catálogo de demostración creado.' : 'Demo ya inicializada. Sin cambios.');
    } catch {
        console.error('Seed cancelado. Revisá autorización, destino, contraseñas, estado de la base y conexión.');
        process.exitCode = 1;
    }
}
