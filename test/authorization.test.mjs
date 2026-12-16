import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { after, before, beforeEach, mock, test } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import redis from "redis";
import sharp from "sharp";
import cloudinary from "../src/config/cloudinary-config.mjs";
import { connectRedis, disconnectRedis } from "../src/config/redis-config.mjs";
import { errorHandler } from "../src/middleware/error-handler-middleware.mjs";
import { xssSanitizer } from "../src/middleware/sanitizer-middleware.mjs";
import Experience from "../src/model/experience.mjs";
import bookings from "../src/repositories/booking-repository.mjs";
import experiences from "../src/repositories/experience-repository.mjs";
import users from "../src/repositories/user-repository.mjs";

// Solo se montan los routers. El arranque de app.mjs cargaría el entorno y conectaría Atlas.
const secret = randomBytes(32).toString("hex");
process.env.JWT_SECRET = secret;
const { default: imagesRouter } = await import("../src/routes/v1/image.mjs");
const { default: experiencesRouter } = await import("../src/routes/v1/experience.mjs");
const owner = "a".repeat(24);
const other = "b".repeat(24);
const id = "c".repeat(24);
const token = (id, role) => jwt.sign({ id, role, plan: "premium", email: "test@example.invalid" }, secret);
const creator = token(owner, "creator");
const stranger = token(other, "creator");
const user = token(other, "user");
const cache = new Map();
const assets = new Map();
const references = new Set();
const writes = [];
const base = "https://res.cloudinary.com/test-uy/image/upload/v123/";
const legacy = base + "vercel_uploads/old.jpg";
let server, upload, lookup, destroy;

before(async () => {
    mock.method(Experience.db, "transaction", operation => operation());
    mock.method(bookings, "hasBookings", async () => false);
    mock.method(bookings, "countConfirmedParticipants", async () => 0);
    mock.method(redis, "createClient", () => ({
        isOpen: true, on() {}, async connect() {}, async close() {},
        get: (key) => cache.get(key),
        setEx: (key, ttl, value) => cache.set(key, value),
        del: (key) => Number(cache.delete(key)),
    }));
    await connectRedis("redis://127.0.0.1:6379");
    cloudinary.config({ cloud_name: "test-uy" });
    upload = mock.method(cloudinary.uploader, "upload", async (file, options) => {
        const { public_id, context } = options;
        const secure_url = base + public_id + "." + file.slice(11, file.indexOf(";")).replace("jpeg", "jpg");
        assets.set(public_id, { public_id, secure_url, context: { custom: context } });
        return { public_id, secure_url };
    });
    lookup = mock.method(cloudinary.api, "resources_by_ids", async (keys, options) => {
        assert.equal(options.context, true);
        return { resources: keys.map((key) => assets.get(key)).filter(Boolean) };
    });
    destroy = mock.method(cloudinary.uploader, "destroy", async (key) => ({
        result: assets.delete(key) ? "ok" : "not found",
    }));

    mock.method(users, "getById", async (creatorId, projection) => {
        assert.equal(projection, "plan");
        return { plan: "premium" };
    });
    mock.method(experiences, "createExperience", async (data) => {
        for (const url of data.images ?? []) references.add(url);
        return { ...data, _id: id };
    });
    // Mantener los filtros y las proyecciones reales de Mongoose sin ejecutar consultas.
    mock.method(Experience.Query.prototype, "exec", async function () {
        if (this.op === "findOne" && this.getFilter().images instanceof RegExp) {
            const { images, creator } = this.getFilter();
            assert.equal(creator, undefined);
            return [...references].some(url => images.test(url)) ? { _id: id } : null;
        }
        if (["findOneAndUpdate", "findOneAndDelete"].includes(this.op)) {
            writes.push({ filter: this.getFilter(), update: this.getUpdate() });
            if (this.getFilter().creator !== owner) return null;
            if (this.op === "findOneAndDelete") return { _id: id };
        }
        assert.equal(this.mongooseOptions().populate.creator.select, "name");
        const record = { _id: id, creator: { _id: owner, name: "Ana" }, images: [legacy], ...this.getUpdate()?.$set };
        return this.op === "find" ? [record] : record;
    });

    const app = express();
    app.use(express.json({ limit: "12mb" }), xssSanitizer);
    app.use("/images", imagesRouter);
    app.use("/experiences", experiencesRouter);
    app.use(errorHandler);
    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
});

beforeEach(() => {
    references.clear();
    assets.clear();
    cache.clear();
});

after(async () => {
    server?.close();
    await disconnectRedis();
    mock.restoreAll();
});

async function request(method, path, auth, body) {
    const headers = { "Content-Type": "application/json" };
    if (auth) headers.Authorization = "Bearer " + auth;
    const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
        method, headers, body: JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
}

const dataUrl = (bytes, format = "png") => `data:image/${format};base64,${bytes.toString("base64")}`;
const photo = (format) => sharp({
    create: { width: 12, height: 12, channels: 3, background: "green" },
}).toFormat(format).toBuffer();
const imagePath = (key) => "/images/" + encodeURIComponent(key);

test("imágenes: ambas rutas exigen un JWT válido y rol creator", async () => {
    const path = imagePath(`experiencias_uy/${owner}/${"d".repeat(32)}`);
    const badIdentity = token({ $ne: owner }, "creator");
    for (const [auth, expected] of [[null, 401], ["invalid", 401], [badIdentity, 401], [user, 403]]) {
        assert.equal((await request("POST", "/images", auth, {})).status, expected);
        assert.equal((await request("DELETE", path, auth)).status, expected);
    }
    assert.equal(upload.mock.callCount() + lookup.mock.callCount() + destroy.mock.callCount(), 0);
});

test("imágenes: rechaza fuentes externas, Base64 inválido, archivos dañados, MIME falso y exceso de tamaño", async () => {
    const count = upload.mock.callCount();
    const png = await photo("png");
    const corrupt = Buffer.from(png);
    corrupt.fill(0, 45, corrupt.length - 12);
    for (const file of [
        undefined, {}, "https://example.invalid/image.jpg", "file:///photo.png",
        "data:image/png;base64,!!!", "data:image/svg+xml;base64,PHN2Zy8+",
        dataUrl(Buffer.from("texto")), dataUrl(png, "jpeg"), dataUrl(png.subarray(0, -1)), dataUrl(corrupt),
    ]) {
        assert.equal((await request("POST", "/images", creator, { file })).status, 400);
    }
    const file = dataUrl(Buffer.alloc(8 * 1024 * 1024 + 1));
    assert.equal((await request("POST", "/images", creator, { file })).status, 413);
    assert.equal(upload.mock.callCount(), count);
});

test("imágenes: admite los cuatro formatos y solo su creador puede borrarlos", async () => {
    for (const format of ["jpeg", "png", "gif", "webp"]) {
        const file = dataUrl(await photo(format), format);
        const { status, body } = await request("POST", "/images", creator, {
            file, creator: other, public_id: "inventado", context: { creator_id: other },
        });
        assert.equal(status, 200);
        assert.match(body.public_id, new RegExp(`^experiencias_uy/${owner}/[a-f0-9]{32}$`));
        assert.ok(body.secure_url);
        const [, options] = upload.mock.calls.at(-1).arguments;
        assert.equal(options.context.creator_id, owner);
        assert.equal(options.overwrite, false);
        const path = imagePath(body.public_id);
        const count = lookup.mock.callCount();
        assert.equal((await request("DELETE", path, stranger)).status, 403);
        assert.equal(lookup.mock.callCount(), count);
        assert.equal((await request("DELETE", path, creator)).status, 200);
        assert.equal(assets.has(body.public_id), false);
    }
});

test("imágenes: rechaza identificadores antiguos, rutas manipuladas y propiedad sin verificar", async () => {
    const key = `experiencias_uy/${owner}/${"d".repeat(32)}`;
    const count = destroy.mock.callCount();
    for (const invalid of ["vercel_uploads/old", key + "/../photo", key + ".jpg", encodeURIComponent(key)]) {
        assert.equal((await request("DELETE", imagePath(invalid), creator)).status, 403);
    }
    assert.equal((await request("DELETE", imagePath(key), creator)).status, 404);
    assets.set(key, { public_id: key });
    assert.equal((await request("DELETE", imagePath(key), creator)).status, 403);
    assets.set(key, { public_id: key, context: { custom: { creator_id: other } } });
    assert.equal((await request("DELETE", imagePath(key), creator)).status, 403);
    lookup.mock.mockImplementationOnce(async () => { throw new Error("Servicio simulado no disponible"); });
    assert.equal((await request("DELETE", imagePath(key), creator)).status, 502);
    assert.equal(destroy.mock.callCount(), count);
});

const data = {
    title: "Paseo", description: "Visita guiada", location: "Rocha", category: id,
    price: 10, capacity: 5, date: "2099-01-01T12:00:00Z",
};

test("experiencias: al crear solo se acepta el propietario autenticado", async () => {
    const created = await request("POST", "/experiences", creator, data);
    assert.equal(created.status, 201);
    assert.equal(created.body.data.creator, owner);
    for (const field of ["userId", "creator", "_id"]) {
        assert.equal((await request("POST", "/experiences", creator, { ...data, [field]: other })).status, 400);
    }
});

test("experiencias: admite la URL de subida propia y conserva las antiguas sin aceptar fuentes arbitrarias", async () => {
    const { body } = await request("POST", "/images", creator, { file: dataUrl(await photo("png")) });
    const images = [body.secure_url];
    const path = "/experiences/" + id;
    const lookups = lookup.mock.callCount();
    assert.equal((await request("PUT", path, creator, { images: [legacy] })).status, 200);
    assert.equal(lookup.mock.callCount(), lookups);
    assert.equal((await request("POST", "/experiences", creator, { ...data, images: [legacy] })).status, 400);
    assert.equal((await request("POST", "/experiences", creator, { ...data, images })).status, 201);
    assert.equal((await request("POST", "/experiences", stranger, { ...data, images })).status, 400);
    assert.equal((await request("PUT", path, creator, { images: [legacy, ...images] })).status, 200);
    for (const url of ["https://example.invalid/photo.png", body.secure_url.replace("test-uy", "other")]) {
        assert.equal((await request("POST", "/experiences", creator, { ...data, images: [url] })).status, 400);
        assert.equal((await request("PUT", path, creator, { images: [url] })).status, 400);
    }
});

test("experiencias: falsificar la ruta, la versión o el propietario no permite asociar una imagen", async () => {
    const key = `experiencias_uy/${owner}/${"e".repeat(32)}`;
    const url = base + key + ".jpg";
    const count = writes.length;
    for (const [resource, expected] of [
        [undefined, 404],
        [{}, 403],
        [{ context: { custom: { creator_id: other } } }, 403],
        [{ context: { custom: { creator_id: owner } }, secure_url: url.replace("v123", "v456") }, 400],
    ]) {
        if (resource) assets.set(key, { public_id: key, secure_url: url, ...resource });
        assert.equal((await request("POST", "/experiences", creator, { ...data, images: [url] })).status, expected);
        assert.equal((await request("PUT", "/experiences/" + id, creator, { images: [url] })).status, expected);
    }
    assert.equal(writes.length, count);
});

test("imágenes: no se elimina una imagen referenciada, incluso si la URL tiene otra versión", async () => {
    const { body } = await request("POST", "/images", creator, { file: dataUrl(await photo("png")) });
    const path = imagePath(body.public_id);
    const count = destroy.mock.callCount();
    const created = await request("POST", "/experiences", creator, { ...data, images: [body.secure_url] });
    assert.equal(created.status, 201);
    assert.equal((await request("DELETE", path, creator)).status, 409);
    references.clear();
    references.add(body.secure_url.replace("v123", "v124"));
    assert.equal((await request("DELETE", path, creator)).status, 409);
    assert.equal(destroy.mock.callCount(), count);
    references.clear();
    assert.equal((await request("DELETE", path, creator)).status, 200);
});

test("imágenes: un borrado concurrente no se interpone entre la verificación y la escritura", async (t) => {
    const { body } = await request("POST", "/images", creator, { file: dataUrl(await photo("png")) });
    const writing = Promise.withResolvers();
    const resume = Promise.withResolvers();
    t.mock.method(experiences, "createExperience", async (record) => {
        writing.resolve();
        await resume.promise;
        return record;
    });
    const pending = request("POST", "/experiences", creator, { ...data, images: [body.secure_url] });
    try {
        await Promise.race([writing.promise, pending.then(() => assert.fail("No se inició la escritura"))]);
        assert.equal((await request("DELETE", imagePath(body.public_id), creator)).status, 409);
        assert.ok(assets.has(body.public_id));
    } finally {
        resume.resolve();
    }
    assert.equal((await pending).status, 201);
});

test("experiencias: rechaza campos de identidad, operadores y cambios ajenos", async () => {
    const count = writes.length;
    const path = "/experiences/" + id;
    for (const field of ["creator", "userId", "_id", "id", "creator._id", "$set", "$unset"]) {
        const result = await request("PUT", path, creator, { price: 20, [field]: other });
        assert.equal(result.status, 400);
    }
    for (const auth of [user, stranger]) {
        assert.equal((await request("PUT", path, auth, { price: 20 })).status, 403);
        assert.equal((await request("DELETE", path, auth)).status, 403);
    }
    assert.equal(writes.length, count);
});

test("experiencias: los filtros de escritura comprueban el creador y solo se actualizan campos editables", async () => {
    const path = "/experiences/" + id;
    const updated = await request("PUT", path, creator, { price: 20 });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.price, 20);
    assert.deepEqual(writes.at(-1).filter, { _id: id, creator: owner });
    await experiences.update(id, owner, { price: 21, creator: other, _id: other, userId: other, $unset: {} });
    assert.deepEqual(writes.at(-1).update, { $set: { price: 21 } });
    assert.equal(await experiences.update(id, other, { price: 22 }), null);
    assert.equal((await request("DELETE", path, creator)).status, 200);
    assert.deepEqual(writes.at(-1).filter, { _id: id, creator: owner });
    assert.equal(await experiences.delete(id, other), null);
});

test("experiencias: las tres consultas omiten correos y descartan cupos obsoletos de Redis", async t => {
    const aggregate = t.mock.method(Experience.collection, "aggregate", () => ({
        toArray: async () => [{ _id: id, creator: owner, capacity: 5, occupancy: 2, date: "2099-01-01" }]
    }));
    t.mock.method(Experience, "populate", async (rows, fields) => {
        assert.equal(fields.find(field => field.path === "creator").select, "name");
        return rows.map(row => ({ ...row, creator: { _id: owner, name: "Ana" } }));
    });
    for (const [path, key] of [
        ["/experiences", "experiences:v2:all"],
        ["/experiences/" + id, "experiences:v2:item:" + id],
        ["/experiences/user/" + owner, "experiences:v2:user:" + owner],
    ]) {
        const stale = { availableSpots: 5, creator: { email: "private@example.invalid", plan: "premium" } };
        cache.set(key, JSON.stringify(key.includes(":item:") ? stale : [stale]));
        const { status, body } = await request("GET", path, user);
        assert.equal(status, 200);
        assert.equal(body.source, "database");
        const record = body.data ?? body.experiences[0];
        assert.deepEqual(record.creator, { _id: owner, name: "Ana" });
        assert.equal(record.availableSpots, 3);
        assert.equal(record.occupancy, undefined);
    }
    assert.equal(aggregate.mock.callCount(), 3);
});

test("prueba.http: las contraseñas y cabeceras de autorización solo usan variables locales", async () => {
    const http = await readFile(new URL("../src/prueba.http", import.meta.url), "utf8");
    const lines = http.split(/\r?\n/);
    const passwords = lines.filter((s) => /"password"\s*:/i.test(s));
    const headers = lines.filter((s) => /^\s*Authorization:/i.test(s));
    assert.ok(passwords.length && headers.length);
    assert.ok(passwords.every((s) => /^\s*"password":\s*"\{\{\$processEnv EXPERIENCIAS_PASSWORD\}\}"\s*,?\s*$/.test(s)));
    assert.ok(headers.every((s) => /^Authorization: Bearer \{\{\$processEnv EXPERIENCIAS_(CREATOR|USER)_TOKEN\}\}$/.test(s)));
    assert.ok(!/eyJ[\w-]+\.[\w-]+\.[\w-]+/.test(http));
});
