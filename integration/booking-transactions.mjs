import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';
import Booking from '../src/model/booking.mjs';
import Category from '../src/model/category.mjs';
import Experience from '../src/model/experience.mjs';
import User from '../src/model/user.mjs';
import bookings from '../src/repositories/booking-repository.mjs';
import { cancel, deleteExperience, reserve, updateExperience } from '../src/services/booking-service.mjs';

const id = () => new mongoose.Types.ObjectId().toString();
const creator = id();
const category = id();
const users = Array.from({ length: 21 }, id);
const dbName = 'booking_test_' + randomUUID().replaceAll('-', '');

before(async () => {
    // Solo se acepta un puerto local. Nunca se toma una URI de la aplicación.
    const port = Number(process.env.BOOKING_TEST_PORT);
    assert.ok(Number.isInteger(port) && port > 0 && port < 65536, 'Falta un BOOKING_TEST_PORT local válido');
    await mongoose.connect(`mongodb://127.0.0.1:${port}/${dbName}`, {
        directConnection: true,
        replicaSet: 'uyBookingTests',
        serverSelectionTimeoutMS: 5000,
        monitorCommands: true
    });
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    assert.equal(hello.setName, 'uyBookingTests');
    assert.equal(hello.isWritablePrimary, true);
    await Promise.all([Experience.init(), Booking.init(), Category.init(), User.init()]);
    await Category.create({ _id: category, name: 'Prueba', description: 'Categoría de integración' });
    await User.create({ _id: creator, name: 'Creador', password: randomUUID(), email: 'creator@example.invalid' });
    await User.insertMany(users.map((_id, i) => ({
        _id, name: 'Participante ' + i, email: `user${i}@example.invalid`, password: randomUUID(), role: 'user'
    })));
});

after(async () => {
    await mongoose.disconnect();
});

async function experience(capacity, date = new Date(Date.now() + 86400000)) {
    const doc = await Experience.create({
        title: 'Visita', description: 'Prueba local', location: 'Salto',
        creator, category, date, capacity, price: 10
    });
    return doc.id;
}

const book = (experienceId, user = users[0], numberOfParticipants = 1) =>
    reserve(user, { experienceId, numberOfParticipants });

async function checkOccupancy(experienceId, expected) {
    const doc = await Experience.findById(experienceId);
    const rows = await Booking.find({ experience: experienceId, status: 'confirmed' });
    const total = rows.reduce((sum, row) => sum + row.numberOfParticipants, 0);
    assert.equal(total, expected);
    assert.ok(total <= doc.capacity);
}

async function race(requests, successes, statusCode) {
    const results = await Promise.allSettled(requests);
    for (const result of results) {
        if (result.status === 'rejected') assert.equal(result.reason.statusCode, statusCode, result.reason.message);
    }
    assert.equal(results.filter(result => result.status === 'fulfilled').length, successes);
}

test('dos usuarios compiten por el último cupo', async () => {
    const exp = await experience(3);
    await book(exp, users[0], 2);
    await race([book(exp, users[1]), book(exp, users[2])], 1, 400);
    await checkOccupancy(exp, 3);
});

test('varios grupos agotan exactamente la capacidad y una solicitud posterior falla', async () => {
    const exp = await experience(10);
    await race(users.slice(1).map(user => book(exp, user, 2)), 5, 400);
    await assert.rejects(book(exp), { statusCode: 400 });
    await checkOccupancy(exp, 10);
});

test('solicitudes duplicadas del mismo usuario confirman una sola reserva', async () => {
    const exp = await experience(10);
    const user = users[0];
    await race(Array.from({ length: 6 }, () => book(exp, user)), 1, 409);
    assert.equal(await Booking.countDocuments({ experience: exp, user }), 1);
    await checkOccupancy(exp, 1);
});

test('cancelación simultánea con una nueva reserva', async () => {
    const exp = await experience(1);
    const user = users[1];
    const original = await book(exp, user);
    const [cancelled, next] = await Promise.allSettled([cancel(original.id, user), book(exp)]);
    assert.equal(cancelled.status, 'fulfilled');
    assert.equal((await Booking.findById(original.id)).status, 'cancelled');
    if (next.status === 'rejected') assert.equal(next.reason.statusCode, 400);
    await checkOccupancy(exp, next.status === 'fulfilled' ? 1 : 0);
});

test('la reducción simultánea de capacidad y la reserva no pueden confirmar ambas', async () => {
    const exp = await experience(3);
    await book(exp);
    const [change, reservation] = await Promise.allSettled([
        updateExperience(exp, creator, { capacity: 1 }), book(exp, users[1], 2)
    ]);
    const reduced = change.status === 'fulfilled';
    if (reduced) assert.equal(reservation.reason.statusCode, 400);
    else {
        assert.equal(change.reason.statusCode, 409);
        assert.equal(reservation.status, 'fulfilled');
    }
    assert.equal((await Experience.findById(exp)).capacity, reduced ? 1 : 3);
    await checkOccupancy(exp, reduced ? 1 : 3);
});

test('la eliminación simultánea con una reserva nunca deja una referencia huérfana', async () => {
    const exp = await experience(2);
    const [deletion, reservation] = await Promise.allSettled([deleteExperience(exp, creator), book(exp)]);
    if (deletion.status === 'fulfilled') {
        assert.equal(reservation.reason.statusCode, 404);
        assert.equal(await Booking.countDocuments({ experience: exp }), 0);
        assert.equal(await Experience.findById(exp), null);
    } else {
        assert.equal(deletion.reason.statusCode, 409);
        assert.equal(reservation.status, 'fulfilled');
        await checkOccupancy(exp, 1);
    }
});

test('una experiencia vencida rechaza altas y reactivaciones', async () => {
    const exp = await experience(2);
    const user = users[1];
    const original = await book(exp, user);
    await cancel(original.id, user);
    await updateExperience(exp, creator, { date: new Date(0) });
    await assert.rejects(book(exp), { statusCode: 400 });
    await assert.rejects(book(exp, user), { statusCode: 400 });
    assert.equal((await Booking.findById(original.id)).status, 'cancelled');
    await checkOccupancy(exp, 0);
});

test('reactivar conserva el historial, respeta el cupo y recalcula el importe una sola vez', async () => {
    const exp = await experience(2);
    const user = users[0];
    const original = await reserve(user, { experienceId: exp, numberOfParticipants: 2, notes: 'Grupo' });
    const cancelled = await cancel(original.id, user);
    await assert.rejects(deleteExperience(exp, creator), { statusCode: 409 });
    await updateExperience(exp, creator, { price: 15, capacity: 1 });
    await assert.rejects(book(exp, user, 2), { statusCode: 400 });
    await race([book(exp, user), book(exp, user)], 1, 409);
    const rows = await Booking.find({ experience: exp }).select('+previousCancellations');
    assert.equal(rows.length, 1);
    const [row] = rows;
    assert.equal(row.id, original.id);
    assert.equal(row.totalPrice, 15);
    assert.equal(row.notes, '');
    assert.deepEqual(row.createdAt, original.createdAt);
    assert.equal(row.previousCancellations.length, 1);
    const [first] = row.previousCancellations;
    assert.equal(first.numberOfParticipants, 2);
    assert.equal(first.totalPrice, 20);
    assert.equal(first.notes, 'Grupo');
    assert.deepEqual(first.cancelledAt, cancelled.updatedAt);
    assert.ok(first.reactivatedAt >= first.cancelledAt && first.reactivatedAt <= row.updatedAt);

    const second = await cancel(row.id, user);
    const renewed = await reserve(user, { experienceId: exp, numberOfParticipants: 1, notes: 'Individual' });
    assert.equal(renewed.id, original.id);
    assert.equal(renewed.previousCancellations, undefined);
    const history = (await Booking.findById(row.id).select('+previousCancellations')).previousCancellations;
    assert.equal(history.length, 2);
    assert.deepEqual(history[0].toObject(), first.toObject());
    assert.equal(history[1].numberOfParticipants, 1);
    assert.equal(history[1].totalPrice, 15);
    assert.equal(history[1].notes, '');
    assert.deepEqual(history[1].cancelledAt, second.updatedAt);
    assert.ok(history[1].reactivatedAt >= history[1].cancelledAt);
    await checkOccupancy(exp, 1);
});

test('un error real de clave duplicada tras guardar revierte reserva y versión', async t => {
    const exp = await experience(2);
    const previous = await Experience.findById(exp).lean();
    t.mock.method(bookings, 'getBookingById', async (bookingId, session) => {
        // Provocar un fallo de persistencia dentro de la misma transacción.
        await Booking.collection.insertOne({ _id: bookingId }, { session });
    });
    await assert.rejects(book(exp), { code: 11000 });
    assert.equal(await Booking.countDocuments({ experience: exp }), 0);
    assert.deepEqual(await Experience.findById(exp).lean(), previous);
});

test('todas las consultas, incluidos los populate, comparten la transacción de alta', async () => {
    const exp = await experience(2);
    const client = mongoose.connection.getClient();
    const commands = [];
    const record = event => {
        if (event.databaseName === dbName) commands.push(event.command);
    };
    client.on('commandStarted', record);
    try {
        await book(exp);
    } finally {
        client.off('commandStarted', record);
    }
    assert.ok(commands.some(command => command.insert === 'bookings'));
    assert.ok(commands.some(command => command.find === 'users'));
    for (const command of commands) {
        assert.equal(command.autocommit, false);
        assert.deepEqual(command.lsid, commands[0].lsid);
        assert.deepEqual(command.txnNumber, commands[0].txnNumber);
    }
});

test('un conflicto de escritura real reintenta la transacción y relee el precio', async t => {
    const exp = await experience(1);
    const client = mongoose.connection.getClient();
    const writer = client.startSession();
    const conflict = Promise.withResolvers();
    const attempts = [];
    const record = ({ command }) => {
        if (command.findAndModify === 'experiences' && command.startTransaction) {
            attempts.push(command.txnNumber.toString());
        }
    };
    const failed = ({ failure }) => {
        if (failure.code === 112) conflict.resolve(failure);
    };
    client.on('commandStarted', record);
    client.on('commandFailed', failed);
    let pending;
    let timeout;
    try {
        writer.startTransaction();
        await Experience.updateOne({ _id: exp }, { $set: { price: 19 } }, { session: writer });
        // Retener la escritura hasta observar el conflicto de la reserva en el servidor.
        pending = book(exp);
        timeout = setTimeout(() => conflict.reject(new Error('No se observó WriteConflict')), 5000);
        const error = await Promise.race([conflict.promise, pending]);
        assert.equal(error.code, 112);
        assert.ok(error.hasErrorLabel('TransientTransactionError'));
        await writer.commitTransaction();
        const booking = await pending;
        assert.ok(new Set(attempts).size >= 2);
        assert.equal(booking.totalPrice, 19);
        await checkOccupancy(exp, 1);
        t.diagnostic(`WriteConflict 112, intentos: ${attempts.length}, precio final: ${booking.totalPrice}`);
    } finally {
        clearTimeout(timeout);
        client.off('commandStarted', record);
        client.off('commandFailed', failed);
        await writer.endSession();
        if (pending) await Promise.allSettled([pending]);
    }
});
