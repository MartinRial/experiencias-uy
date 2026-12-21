import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { demoUri, seedDemo } from '../scripts/seed-demo.mjs';

const local = {
    MONGO_DB_IN_USE: 'LOCAL', MONGO_LOCAL_URL: '127.0.0.1', MONGO_LOCAL_PORT: '27017',
    MONGO_LOCAL_DB: 'experienciasuy_demo', DEMO_SEED_CONFIRM: 'experienciasuy_demo',
};

test('demo exige autorización exacta y rechaza la base original antes de conectar', async t => {
    const connect = t.mock.method(mongoose, 'createConnection', () => { throw new Error('Conexión inesperada'); });
    for (const override of [
        { DEMO_SEED_CONFIRM: undefined }, { DEMO_SEED_CONFIRM: 'true' },
        { MONGO_LOCAL_DB: 'experienciasuy' }, { MONGO_LOCAL_DB: 'experienciasuy_demo_extra' },
        { MONGO_DB_IN_USE: 'ATLAS', MONGO_ATLAS_DB: 'experienciasuy' },
        { MONGO_DB_IN_USE: undefined }, { MONGO_LOCAL_URL: 'example.invalid' },
    ]) {
        await assert.rejects(seedDemo({ ...local, ...override }), /Destino|localhost/);
    }
    await assert.rejects(seedDemo(local), /contraseñas/);
    assert.equal(connect.mock.callCount(), 0);
    assert.equal(new URL(demoUri(local)).pathname, '/experienciasuy_demo');
});
