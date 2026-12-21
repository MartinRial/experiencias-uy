import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { after, before, beforeEach, test } from 'node:test';
import express from 'express';
import jwt from 'jsonwebtoken';
import { Types } from 'mongoose';
import { errorHandler } from '../src/middleware/error-handler-middleware.mjs';
import { xssSanitizer } from '../src/middleware/sanitizer-middleware.mjs';
import Booking from '../src/model/booking.mjs';
import bookings from '../src/repositories/booking-repository.mjs';
import experiences from '../src/repositories/experience-repository.mjs';

const secret = randomBytes(32).toString('hex');
process.env.JWT_SECRET = secret;
const { default: router } = await import('../src/routes/v1/booking.mjs');
const user = new Types.ObjectId();
const creator = new Types.ObjectId();
const experience = new Types.ObjectId();
const experienceId = experience.toString();
const single = { experienceId, numberOfParticipants: 1 };
let server;

beforeEach(t => {
    t.mock.method(Booking.db, 'transaction', operation => operation());
});

before(async () => {
    const app = express();
    app.use(express.json(), xssSanitizer);
    app.use('/api/v1/bookings', router);
    app.use(errorHandler);
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
});

after(() => server.close());

async function request(method, path, body, actor = user) {
    const headers = { 'Content-Type': 'application/json' };
    if (actor) {
        const role = actor === creator ? 'creator' : 'user';
        const token = jwt.sign({ id: actor.toString(), role, email: 'test@example.invalid' }, secret);
        headers.Authorization = 'Bearer ' + token;
    }
    const url = `http://127.0.0.1:${server.address().port}/api/v1/bookings${path}`;
    const response = await fetch(url, { method, headers, body: JSON.stringify(body) });
    return { status: response.status, body: await response.json() };
}

function mockParticipants(t, records) {
    // Interceptar la colección permite comprobar los tipos que Mongoose enviaría a MongoDB.
    t.mock.method(Booking.collection, 'aggregate', ([{ $match }, { $group }]) => {
        assert.ok($match.experience instanceof Types.ObjectId);
        assert.equal($match.status, 'confirmed');
        assert.deepEqual($group, { _id: null, totalParticipants: { $sum: '$numberOfParticipants' } });
        const matches = records.filter(row =>
            row.experience.equals($match.experience) && row.status === $match.status
        );
        const totalParticipants = matches.reduce((sum, row) => sum + row.numberOfParticipants, 0);
        return { toArray: async () => matches.length ? [{ totalParticipants }] : [] };
    });
}

function mockCreation(t, capacity, records = []) {
    t.mock.method(experiences, 'lockForBooking', async () => ({
        creator, capacity, price: 20, date: '2099-01-01',
    }));
    t.mock.method(bookings, 'findForUser', async () => null);
    mockParticipants(t, records);
    let saved;
    t.mock.method(bookings, 'getBookingById', async () => saved);
    return t.mock.method(Booking.collection, 'insertOne', async doc => {
        saved = doc;
        return { acknowledged: true, insertedId: doc._id };
    });
}

test('reservas: suma personas confirmadas de una sola experiencia y devuelve cero si no hay coincidencias', async t => {
    const other = new Types.ObjectId();
    mockParticipants(t, [
        { experience, status: 'confirmed', numberOfParticipants: 2 },
        { experience, status: 'confirmed', numberOfParticipants: 3 },
        { experience, status: 'cancelled', numberOfParticipants: 4 },
        { experience: other, status: 'confirmed', numberOfParticipants: 7 },
    ]);
    assert.equal(await bookings.countConfirmedParticipants(experienceId), 5);
    assert.equal(await bookings.countConfirmedParticipants(other.toString()), 7);
    assert.equal(await bookings.countConfirmedParticipants(new Types.ObjectId().toString()), 0);
});

test('reservas: rechaza el exceso de cupo y permite ocupar exactamente las plazas restantes', async t => {
    const insert = mockCreation(t, 5, [
        { experience, status: 'confirmed', numberOfParticipants: 3 },
        { experience, status: 'cancelled', numberOfParticipants: 2 },
    ]);

    const excess = await request('POST', '', { experienceId, numberOfParticipants: 3 });
    assert.equal(excess.status, 400);
    assert.equal(insert.mock.callCount(), 0);

    const result = await request('POST', '', { experienceId, numberOfParticipants: 2, notes: 'Grupo' });
    assert.equal(result.status, 201);
    assert.equal(result.body.data.user, user.toString());
    assert.equal(result.body.data.experience, experienceId);
    assert.equal(result.body.data.numberOfParticipants, 2);
    assert.equal(result.body.data.totalPrice, 40);
    assert.equal(result.body.data.notes, 'Grupo');
});

for (const numberOfParticipants of [1, 50]) {
    test(`reservas: acepta el límite de ${numberOfParticipants} y confirma con el precio calculado`, async t => {
        mockCreation(t, 50);
        const result = await request('POST', '', { experienceId, numberOfParticipants });
        assert.equal(result.status, 201);
        assert.equal(result.body.data.numberOfParticipants, numberOfParticipants);
        assert.equal(result.body.data.totalPrice, numberOfParticipants * 20);
        assert.equal(result.body.data.status, 'confirmed');
    });
}

test('reservas: solo el creador puede consultar las reservas de la experiencia', async t => {
    t.mock.method(experiences, 'getById', async () => ({ creator: { _id: creator } }));
    const find = t.mock.method(bookings, 'getBookingsByExperience', async () => []);
    const path = '/experience/' + experienceId;
    assert.equal((await request('GET', path)).status, 403);
    assert.equal(find.mock.callCount(), 0);
    assert.equal((await request('GET', path, undefined, creator)).status, 200);
    assert.deepEqual(find.mock.calls[0].arguments, [experienceId]);
});

test('reservas: rechaza identificadores inválidos antes de consultar o modificar datos', async t => {
    const find = t.mock.method(experiences, 'getById', async () => null);
    const lock = t.mock.method(experiences, 'lockForBooking', async () => null);
    const cancel = t.mock.method(bookings, 'cancelBooking', async () => null);
    for (const id of ['123', 'g'.repeat(24), 'f'.repeat(25)]) {
        assert.equal((await request('POST', '', { ...single, experienceId: id })).status, 400);
        assert.equal((await request('PATCH', '/' + id + '/cancel')).status, 400);
        assert.equal((await request('GET', '/experience/' + id)).status, 400);
    }
    assert.equal(find.mock.callCount() + lock.mock.callCount() + cancel.mock.callCount(), 0);
});

test('reservas: exige un entero entre 1 y 50 y rechaza campos fuera del contrato', async t => {
    const find = t.mock.method(experiences, 'lockForBooking', async () => null);
    for (const numberOfParticipants of [undefined, null, 0, -1, 1.5, 51, '1', true, [], {}]) {
        assert.equal((await request('POST', '', { experienceId, numberOfParticipants })).status, 400);
    }
    for (const body of [
        undefined, {}, { numberOfParticipants: 1 }, { ...single, experienceId: { $ne: null } },
        { ...single, participants: 1 }, { ...single, date: '2099-01-01' }, { ...single, user: creator },
        { ...single, status: 'cancelled' }, { ...single, notes: 'a'.repeat(501) },
    ]) {
        assert.equal((await request('POST', '', body)).status, 400);
    }
    assert.equal(find.mock.callCount(), 0);
});

test('reservas: solo el titular autenticado puede cancelar una vez y se liberan sus plazas', async t => {
    t.mock.method(experiences, 'lockForBooking', async () => ({ _id: experience }));
    const row = { _id: new Types.ObjectId(), user, experience, status: 'confirmed', numberOfParticipants: 3 };
    const path = '/' + row._id + '/cancel';
    mockParticipants(t, [row]);
    const update = t.mock.method(Booking.collection, 'findOneAndUpdate', async (filter, change, options) => {
        assert.ok(filter._id instanceof Types.ObjectId && filter.user instanceof Types.ObjectId);
        assert.equal(filter.status, 'confirmed');
        assert.equal(change.$set.status, 'cancelled');
        assert.equal(options.returnDocument, 'after');
        if (!row._id.equals(filter._id) || !row.user.equals(filter.user) || row.status !== filter.status) return null;
        row.status = change.$set.status;
        return { ...row };
    });

    assert.equal((await request('PATCH', path, undefined, null)).status, 401);
    assert.equal(update.mock.callCount(), 0);
    const foreign = await request('PATCH', path, { user: user.toString(), userId: user.toString() }, new Types.ObjectId());
    assert.equal(foreign.status, 404);
    assert.deepEqual(await request('PATCH', '/' + new Types.ObjectId() + '/cancel'), foreign);
    assert.equal(row.status, 'confirmed');
    assert.equal(await bookings.countConfirmedParticipants(experienceId), 3);

    const cancelled = await request('PATCH', path);
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.body.data.status, 'cancelled');
    assert.equal(await bookings.countConfirmedParticipants(experienceId), 0);
    assert.deepEqual(await request('PATCH', path), foreign);
});
