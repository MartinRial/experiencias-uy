import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { accounts, catalog } from '../scripts/demo-catalog.mjs';
import { seedDemo } from '../scripts/seed-demo.mjs';
import { cancel, reserve } from '../src/services/booking-service.mjs';
import { createApp } from '../src/app.mjs';
import { createSession } from '../src/services/session-service.mjs';
import User from '../src/model/user.mjs';
import Category from '../src/model/category.mjs';
import Experience from '../src/model/experience.mjs';
import Booking from '../src/model/booking.mjs';

const models = [User, Category, Experience, Booking];
const snapshot = () => Promise.all(models.map(model => model.find().sort('_id').lean()));

test('demo en replica set vacío, rollback, disponibilidad real y conservación de cambios posteriores', async t => {
    const port = Number(process.env.BOOKING_TEST_PORT);
    assert.ok(Number.isInteger(port) && port > 0 && port < 65536);
    const env = {
        MONGO_DB_IN_USE: 'LOCAL', MONGO_LOCAL_URL: '127.0.0.1', MONGO_LOCAL_PORT: String(port),
        MONGO_LOCAL_DB: 'experienciasuy_demo', DEMO_SEED_CONFIRM: 'experienciasuy_demo',
    };
    for (const { alias } of accounts) {
        env['DEMO_PASSWORD_' + alias.toUpperCase()] = randomBytes(15).toString('base64url');
    }
    await mongoose.connect(`mongodb://127.0.0.1:${port}/experienciasuy_demo`, {
        replicaSet: 'uyBookingTests', directConnection: true, autoCreate: false, autoIndex: false,
        serverSelectionTimeoutMS: 5000,
    });
    t.after(() => mongoose.disconnect());
    const db = mongoose.connection.db;
    const hello = await db.admin().command({ hello: 1 });
    assert.equal(hello.setName, 'uyBookingTests');
    assert.ok(hello.isWritablePrimary);
    assert.deepEqual(await db.listCollections().toArray(), [], 'Se requiere un contenedor de prueba nuevo');

    const last = catalog.at(-1);
    const capacity = last.capacity;
    try {
        last.capacity = 0;
        await assert.rejects(seedDemo(env), /capacity/);
    } finally {
        last.capacity = capacity;
    }
    assert.deepEqual(await snapshot(), [[], [], [], []]);
    assert.equal(await db.collection('demo_seeds').countDocuments(), 0);

    assert.equal(await seedDemo(env), true);
    const initial = await snapshot();
    const [users, categories, experiences, bookings] = initial;
    assert.deepEqual(initial.map(rows => rows.length), [6, 4, 16, 20]);
    assert.equal(await seedDemo(env), false);
    assert.deepEqual(await snapshot(), initial);
    assert.equal(users.filter(u => u.role === 'user').length, 4);
    for (const user of users) {
        const key = 'DEMO_PASSWORD_' + user.email.split('@')[0].toUpperCase();
        assert.ok(await bcrypt.compare(env[key], user.password));
    }
    for (const [plan, count] of [['plus', 5], ['premium', 11]]) {
        const owner = users.find(u => u.role === 'creator' && u.plan === plan);
        assert.equal(experiences.filter(exp => exp.creator.equals(owner._id)).length, count);
    }
    for (const category of categories) {
        assert.equal(experiences.filter(exp => exp.category.equals(category._id)).length, 4);
    }
    assert.equal(new Set(experiences.map(exp => exp.title)).size, 16);
    assert.equal(new Set(bookings.map(b => b.user + '/' + b.experience)).size, bookings.length);
    assert.equal(bookings.filter(b => b.status === 'cancelled').length, 3);
    for (const row of bookings) {
        const exp = experiences.find(e => e._id.equals(row.experience));
        assert.ok(exp && users.some(u => u.role === 'user' && u._id.equals(row.user)));
        assert.equal(row.totalPrice, exp.price * row.numberOfParticipants);
        assert.ok(row.createdAt < exp.date);
    }

    process.env.JWT_SECRET = randomBytes(32).toString('hex');
    const visitor = users.find(u => u.email === 'visitante@example.invalid');
    const server = createApp({ origins: [], trustProxy: 0 }).listen(0, '127.0.0.1');
    t.after(() => server.close());
    await once(server, 'listening');
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/experiences`, {
        headers: { Authorization: 'Bearer ' + createSession(visitor).token },
    });
    assert.equal(response.status, 200);
    const rows = (await response.json()).experiences;
    const counts = { empty: 0, partial: 0, last: 0, full: 0, expired: 0 };
    for (const exp of rows) {
        assert.ok(exp.creator && exp.category && !exp.hasConfirmedBooking);
        assert.deepEqual(exp.images, []);
        const group = bookings.filter(b => b.experience.equals(exp._id));
        const occupied = group.filter(b => b.status === 'confirmed').reduce((sum, b) => sum + b.numberOfParticipants, 0);
        assert.ok(occupied <= exp.capacity);
        assert.equal(exp.isExpired, Date.parse(exp.date) <= Date.now());
        assert.equal(exp.availableSpots, exp.isExpired ? 0 : exp.capacity - occupied);
        assert.equal(exp.isAvailable, exp.availableSpots > 0);
        if (exp.isExpired) counts.expired++;
        else if (!group.length) counts.empty++;
        else if (exp.availableSpots === 0) counts.full++;
        else if (exp.availableSpots === 1) counts.last++;
        else counts.partial++;
    }
    assert.deepEqual(counts, { empty: 8, partial: 4, last: 1, full: 2, expired: 1 });

    const lastSpot = rows.find(exp => exp.availableSpots === 1);
    await reserve(visitor._id.toString(), { experienceId: lastSpot._id, numberOfParticipants: 1 });
    const original = bookings.find(b => b.status === 'confirmed' && b.experience.equals(lastSpot._id));
    await cancel(original._id.toString(), original.user.toString());
    const changed = await snapshot();
    assert.equal(changed[3].length, 21);
    assert.equal(changed[3].find(b => b._id.equals(original._id)).status, 'cancelled');
    const script = fileURLToPath(new URL('../scripts/seed-demo.mjs', import.meta.url));
    const output = execFileSync(process.execPath, [script], { env, encoding: 'utf8' });
    assert.match(output, /Sin cambios/);
    assert.deepEqual(await snapshot(), changed);
    assert.equal(await db.collection('demo_seeds').countDocuments(), 1);
    t.diagnostic('6 cuentas, 4 categorías, 16 experiencias, 17 confirmadas y 3 canceladas. Distribución 8/4/1/2/1.');
});
