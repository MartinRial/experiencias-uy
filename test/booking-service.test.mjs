import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import mongoose from 'mongoose';
import bookings from '../src/repositories/booking-repository.mjs';
import experiences from '../src/repositories/experience-repository.mjs';
import { cancel, deleteExperience, reserve, updateExperience } from '../src/services/booking-service.mjs';

const user = 'a'.repeat(24);
const creator = 'b'.repeat(24);
const experienceId = 'c'.repeat(24);
const request = { experienceId, numberOfParticipants: 1 };

beforeEach(t => {
    // Sesiones del driver sin conexión. Solo se simulan las operaciones de persistencia.
    const client = new mongoose.mongo.MongoClient('mongodb://127.0.0.1:1/?directConnection=true');
    t.mock.method(mongoose.connection, 'startSession', async () => client.startSession());
    t.after(() => client.close());
});

test('un conflicto transitorio vuelve a comprobar la capacidad antes de intentar otra escritura', async t => {
    const lock = t.mock.method(experiences, 'lockForBooking', async () => ({
        creator, capacity: 1, date: '2099-01-01', price: 10
    }));
    t.mock.method(bookings, 'findForUser', async () => null);
    let occupied = 0;
    const count = t.mock.method(bookings, 'countConfirmedParticipants', async () => occupied);
    const insert = t.mock.method(bookings, 'createBooking', async (data, session) => {
        assert.ok(session.inTransaction());
        assert.equal(lock.mock.calls[0].arguments[1], session);
        assert.equal(count.mock.calls[0].arguments[1], session);
        occupied = 1;
        const conflict = new mongoose.mongo.MongoServerError({ code: 112, message: 'Conflicto simulado' });
        conflict.addErrorLabel('TransientTransactionError');
        throw conflict;
    });
    await assert.rejects(reserve(user, request), { statusCode: 400, message: /capacidad/ });
    assert.equal(lock.mock.callCount(), 2);
    assert.equal(count.mock.callCount(), 2);
    assert.equal(insert.mock.callCount(), 1);
});

test('una reserva cancelada solo se reactiva con cupo, fecha vigente y el precio actual', async t => {
    const experience = { creator, capacity: 1, date: '2000-01-01', price: 18 };
    const old = { _id: 'd'.repeat(24), status: 'cancelled' };
    t.mock.method(experiences, 'lockForBooking', async () => experience);
    t.mock.method(bookings, 'findForUser', async () => old);
    t.mock.method(bookings, 'countConfirmedParticipants', async () => 0);
    const reactivate = t.mock.method(bookings, 'reactivate', async () => old);
    t.mock.method(bookings, 'getBookingById', async id => ({ _id: id }));
    await assert.rejects(reserve(user, request), { statusCode: 400, message: /pasadas/ });
    experience.date = '2099-01-01';
    await assert.rejects(reserve(user, { ...request, numberOfParticipants: 2 }), { statusCode: 400 });
    assert.equal(reactivate.mock.callCount(), 0);
    assert.deepEqual(await reserve(user, request), { _id: old._id });
    const [previous, changes] = reactivate.mock.calls[0].arguments;
    assert.equal(previous, old);
    assert.deepEqual(changes, { user, experience: experienceId, numberOfParticipants: 1, totalPrice: 18, notes: '' });
});

test('una cancelación sin experiencia asociada aborta la operación', async t => {
    const write = t.mock.method(bookings, 'cancelBooking', async () => ({ experience: experienceId }));
    t.mock.method(experiences, 'lockForBooking', async (id, session) => {
        assert.equal(id, experienceId);
        assert.equal(session, write.mock.calls[0].arguments[2]);
        return null;
    });
    await assert.rejects(cancel('d'.repeat(24), user), { statusCode: 404 });
    assert.equal(write.mock.callCount(), 1);
});

test('capacidad y eliminación verifican las reservas en la misma sesión que la escritura', async t => {
    const update = t.mock.method(experiences, 'update', async () => ({ capacity: 1 }));
    const remove = t.mock.method(experiences, 'delete', async () => ({ _id: experienceId }));
    t.mock.method(bookings, 'countConfirmedParticipants', async (id, session) => {
        assert.ok(session.inTransaction());
        assert.equal(session, update.mock.calls[0].arguments[3]);
        return 2;
    });
    t.mock.method(bookings, 'hasBookings', async (id, session) => {
        assert.ok(session.inTransaction());
        assert.equal(session, remove.mock.calls[0].arguments[2]);
        return true;
    });
    await assert.rejects(updateExperience(experienceId, creator, { capacity: 1 }), { statusCode: 409 });
    await assert.rejects(deleteExperience(experienceId, creator), { statusCode: 409 });
});
