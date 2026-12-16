import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import Booking from '../src/model/booking.mjs';
import Category from '../src/model/category.mjs';
import Experience from '../src/model/experience.mjs';
import User from '../src/model/user.mjs';
import { errorHandler } from '../src/middleware/error-handler-middleware.mjs';
import { xssSanitizer } from '../src/middleware/sanitizer-middleware.mjs';

const secret = randomUUID();
process.env.JWT_SECRET = secret;
const { default: experiences } = await import('../src/routes/v1/experience.mjs');
const { default: bookings } = await import('../src/routes/v1/booking.mjs');
const dbName = 'availability_test_' + randomUUID().replaceAll('-', '');
let server, creator, user, other, category;

before(async () => {
    const port = Number(process.env.BOOKING_TEST_PORT);
    assert.ok(Number.isInteger(port) && port > 0 && port < 65536, 'Se requiere BOOKING_TEST_PORT local');
    await mongoose.connect(`mongodb://127.0.0.1:${port}/${dbName}`, {
        directConnection: true, replicaSet: 'uyBookingTests', serverSelectionTimeoutMS: 5000, monitorCommands: true
    });
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    assert.equal(hello.setName, 'uyBookingTests');
    assert.ok(hello.isWritablePrimary);
    await Promise.all([Booking.init(), Experience.init(), User.init(), Category.init()]);
    [creator, user, other] = await User.insertMany(['creator', 'user', 'user'].map((role, index) => ({
        name: role, role, plan: 'premium', email: `test${index}@example.invalid`, password: randomUUID()
    })));
    category = await Category.create({ name: 'Prueba', description: 'Categoría local' });
    const app = express();
    app.use(express.json(), xssSanitizer);
    app.use('/experiences', experiences);
    app.use('/bookings', bookings);
    app.use(errorHandler);
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
});

after(async () => {
    server?.close();
    await mongoose.disconnect();
});

async function request(actor, path, method = 'GET', body, status = 200) {
    const { id, role, email, plan } = actor;
    const token = jwt.sign({ id, role, email, plan }, secret);
    const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
        method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });
    const result = await response.json();
    assert.equal(response.status, status, result.message ?? JSON.stringify(result.errors));
    if (method === 'GET') assert.equal(response.headers.get('cache-control'), 'no-store');
    return result;
}

function check(row, capacity, spots, expired = false) {
    assert.equal(row.capacity, capacity);
    assert.equal(row.availableSpots, spots);
    assert.equal(row.isAvailable, spots > 0);
    assert.equal(row.isExpired, expired);
    assert.equal(row.occupancy, undefined);
    assert.equal(row.creator.email, undefined);
}

test('el detalle y los listados reflejan reservas, cancelación, reactivación y edición de capacidad', async () => {
    const data = {
        title: 'Paseo guiado', description: 'Recorrido de prueba', location: 'Salto',
        price: 20, capacity: 5, date: '2099-01-01T12:00:00Z', category: category.id
    };
    const created = (await request(creator, '/experiences', 'POST', data, 201)).data;
    check(created, 5, 5);
    const experienceId = created._id;
    const path = '/experiences/' + experienceId;
    const book = (actor, n, status = 201) => request(actor, '/bookings', 'POST',
        { experienceId, numberOfParticipants: n }, status);
    const verify = async (capacity, spots, mine = false) => {
        const detail = (await request(user, path)).data;
        check(detail, capacity, spots);
        assert.equal(detail.hasConfirmedBooking, mine);
        for (const url of ['/experiences', '/experiences/user/' + creator.id]) {
            const { experiences } = await request(user, url);
            const row = experiences.find(row => row._id === experienceId);
            check(row, capacity, spots);
            assert.equal(row.hasConfirmedBooking, mine);
        }
    };
    await verify(5, 5);
    const first = (await book(user, 3)).data;
    await verify(5, 2, true);
    assert.equal((await request(other, path)).data.hasConfirmedBooking, false);
    check((await request(creator, path, 'PUT', { price: 25 })).data, 5, 2);
    await book(other, 2);
    await verify(5, 0, true);
    await request(other, '/bookings/' + first._id + '/cancel', 'PATCH', {}, 404);
    await verify(5, 0, true);
    await request(user, '/bookings/' + first._id + '/cancel', 'PATCH', {});
    await verify(5, 3);
    await book(user, 4, 400);
    await verify(5, 3);
    assert.equal((await book(user, 1)).data._id, first._id);
    await verify(5, 2, true);
    check((await request(creator, path, 'PUT', { capacity: 3 })).data, 3, 0);
    await verify(3, 0, true);
    assert.deepEqual((await request(user, '/experiences/user/' + other.id)).experiences, []);
});

test('un listado de varias experiencias excluye vencidas de la disponibilidad y evita N+1', async () => {
    const rows = await Experience.insertMany(Array.from({ length: 12 }, (_, index) => ({
        creator, category, title: 'Visita ' + index, description: 'Prueba', location: 'Salto',
        price: 10, capacity: 6, date: index ? '2099-01-01' : '2000-01-01'
    })));
    const client = mongoose.connection.getClient();
    const reads = [];
    const listener = event => {
        if (event.databaseName === dbName) reads.push(event.commandName);
    };
    client.on('commandStarted', listener);
    try {
        const { experiences } = await request(user, '/experiences');
        for (const [i, row] of rows.entries()) {
            check(experiences.find(exp => exp._id === row.id), 6, i ? 6 : 0, i === 0);
        }
        assert.deepEqual(reads.sort(), ['aggregate', 'find', 'find']);
    } finally {
        client.off('commandStarted', listener);
    }
});
