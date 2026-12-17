import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import redis from 'redis';
import { createApp } from '../src/app.mjs';
import { readConfig, mongoUri } from '../src/config/environment.mjs';
import { connectMongo } from '../src/config/mongo-config.mjs';
import { connectRedis, disconnectRedis } from '../src/config/redis-config.mjs';
import { clientKey } from '../src/middleware/rate-limit-middleware.mjs';
import categories from '../src/repositories/category-repository.mjs';
import users from '../src/repositories/user-repository.mjs';
import experiences from '../src/repositories/experience-repository.mjs';

const env = {
    NODE_ENV: 'production', CORS_ORIGINS: 'https://client.example.invalid', JWT_SECRET: randomUUID(),
    MONGO_DB_IN_USE: 'ATLAS', MONGO_ATLAS_CLUSTER: 'cluster.example', MONGO_ATLAS_DB: 'test',
    MONGO_ATLAS_USER: 'test', MONGO_ATLAS_PASSWORD: randomUUID() + '@:/',
    CLOUD_NAME: 'test', CLOUD_API_KEY: randomUUID(), CLOUD_API_SECRET: randomUUID()
};
process.env.JWT_SECRET = env.JWT_SECRET;
const config = readConfig(env);
const creator = { id: 'a'.repeat(24), email: 'test@example.invalid', role: 'creator', plan: 'premium' };

async function start(t, ready = true) {
    if (ready) {
        Object.defineProperty(mongoose.connection, 'readyState', { configurable: true, value: 1 });
        t.after(() => { delete mongoose.connection.readyState; });
    }
    const server = createApp(config).listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => server.close());
    return 'http://127.0.0.1:' + server.address().port;
}

test('configuración explícita, URI codificada y rechazo de orígenes o secretos inseguros', () => {
    assert.ok(config.mongoUri.includes('%40%3A%2F'));
    assert.equal(config.trustProxy, 0);
    for (const key of ['JWT_SECRET', 'MONGO_ATLAS_DB', 'CLOUD_API_SECRET', 'CORS_ORIGINS']) {
        assert.throws(() => readConfig({ ...env, [key]: '' }), new RegExp(key));
    }
    for (const overrides of [
        { JWT_SECRET: 'x' }, { CORS_ORIGINS: '*' }, { CORS_ORIGINS: 'https://site.invalid/path' },
        { PORT: '0' }, { TRUST_PROXY_HOPS: '-1' }, { MONGO_DB_IN_USE: 'otro' }, { REDIS_URL: 'no' }
    ]) assert.throws(() => readConfig({ ...env, ...overrides }));
    const local = { MONGO_DB_IN_USE: 'LOCAL', MONGO_LOCAL_URL: '127.0.0.1', MONGO_LOCAL_PORT: '27017', MONGO_LOCAL_DB: 'test' };
    assert.match(mongoUri(local), /^mongodb:\/\/127\.0\.0\.1:27017\/test\?/);
});

test('App Service solo admite Atlas demo, un origen de Static Web Apps y Redis apagado', () => {
    const azure = {
        ...env, WEBSITE_SITE_NAME: 'demo', PORT: '8080', TRUST_PROXY_HOPS: '1',
        MONGO_ATLAS_DB: 'experienciasuy_demo', CORS_ORIGINS: 'https://demo.1.azurestaticapps.net'
    };
    const config = readConfig(azure);
    assert.equal(config.port, 8080);
    assert.equal(config.trustProxy, 1);
    assert.deepEqual(config.origins, [azure.CORS_ORIGINS]);
    assert.match(config.mongoUri, /\/experienciasuy_demo\?/);
    for (const invalid of [
        { MONGO_ATLAS_DB: 'experienciasuy' }, { MONGO_DB_IN_USE: 'LOCAL' },
        { NODE_ENV: 'development' }, { REDIS_URL: 'redis://localhost:6379' },
        { CORS_ORIGINS: 'https://demo.azurestaticapps.net.example.invalid' },
        { CORS_ORIGINS: azure.CORS_ORIGINS + ',https://other.azurestaticapps.net' }
    ]) assert.throws(() => readConfig({ ...azure, ...invalid }), /App Service|CORS_ORIGINS/);
});

test('Mongo y Redis comparten la conexión pendiente y Redis puede faltar o fallar', async t => {
    const connect = t.mock.method(mongoose, 'connect', async () => {});
    await Promise.all([connectMongo('simulado'), connectMongo('simulado')]);
    assert.equal(connect.mock.callCount(), 1);

    const fake = { on() {}, isOpen: true, connect: async () => {}, close: async () => {} };
    const create = t.mock.method(redis, 'createClient', () => fake);
    assert.equal(await connectRedis(''), null);
    const url = 'redis://127.0.0.1:6379';
    const [first, second] = await Promise.all([connectRedis(url), connectRedis(url)]);
    assert.equal(first, second);
    assert.equal(create.mock.callCount(), 1);
    await disconnectRedis();
    fake.isOpen = false;
    fake.connect = async () => { throw new Error('sin conexión'); };
    assert.equal(await connectRedis(url), null);
});

test('la salud y la API responden 503 sin Mongo y CORS solo habilita el origen configurado', async t => {
    const root = await start(t, false);
    const health = await fetch(root + '/health');
    assert.equal(health.status, 503);
    assert.deepEqual(await health.json(), { status: 'unavailable' });
    const path = root + '/api/v1/categories';
    const allowed = await fetch(path, { headers: { Origin: env.CORS_ORIGINS } });
    assert.equal(allowed.status, 503);
    assert.equal(allowed.headers.get('access-control-allow-origin'), env.CORS_ORIGINS);
    const foreign = await fetch(path, { headers: { Origin: 'https://other.invalid' } });
    assert.equal(foreign.headers.get('access-control-allow-origin'), null);
    assert.equal(clientKey({ ip: '192.0.2.2:1234' }), clientKey({ ip: '192.0.2.2:4567' }));
    assert.equal(clientKey({ ip: '[2001:db8::1]:1234' }), clientKey({ ip: '2001:db8::1' }));
});

test('la API no expone excepciones internas ni fragmentos de JSON inválido', async t => {
    const root = await start(t);
    const marker = randomUUID();
    t.mock.method(categories, 'getAllCategories', async () => { throw new Error(marker); });
    const result = await fetch(root + '/api/v1/categories');
    assert.equal(result.status, 500);
    assert.equal((await result.text()).includes(marker), false);
    const invalid = await fetch(root + '/api/v1/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: marker
    });
    assert.equal(invalid.status, 400);
    assert.equal((await invalid.text()).includes(marker), false);
});

test('identificadores inválidos, sesiones vencidas y roles desconocidos se rechazan', async t => {
    const root = await start(t);
    const get = (path, token) => fetch(root + '/api/v1/' + path, { headers: { Authorization: 'Bearer ' + token } });
    const token = jwt.sign(creator, env.JWT_SECRET);
    for (const path of ['experiences/xyz', 'experiences/user/xyz', 'categories/xyz']) {
        assert.equal((await get(path, token)).status, 400);
    }
    const expired = jwt.sign(creator, env.JWT_SECRET, { expiresIn: -1 });
    const badRole = jwt.sign({ ...creator, role: 'other' }, env.JWT_SECRET);
    for (const invalid of [expired, badRole]) assert.equal((await get('experiences', invalid)).status, 401);
});

test('el límite Plus usa el plan persistido aunque el token indique Premium', async t => {
    const root = await start(t);
    t.mock.method(users, 'getById', async () => ({ plan: 'plus' }));
    const count = t.mock.method(experiences, 'countByCreator', async () => 10);
    const result = await fetch(root + '/api/v1/experiences', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jwt.sign(creator, env.JWT_SECRET) },
        body: JSON.stringify({ title: 'Prueba', description: 'Descripción', price: 10, capacity: 1,
            date: '2099-01-01', category: 'b'.repeat(24), location: 'Salto' }),
    });
    assert.equal(result.status, 403);
    assert.equal(count.mock.callCount(), 1);
});
