import assert from "node:assert/strict";
import { test } from "node:test";
import Category from "../src/model/category.mjs";
import { cargarCategorias } from "../scripts/seed-categories.mjs";

test("categorías: el primer uso completa las faltantes y repetirlo no altera ningún documento", async (t) => {
    const existing = [
        { _id: "original", name: "Cultura", description: "Descripción personalizada", icon: "🎨",
            createdAt: new Date(0), updatedAt: new Date(1000) },
        { _id: "extra", name: "Música", description: "Otra categoría" },
    ];
    const records = structuredClone(existing);
    // Interceptar la colección después de que Mongoose aplique el esquema y los timestamps.
    t.mock.method(Category.collection, "updateOne", async (filter, update, options) => {
        assert.equal(options.upsert, true);
        assert.deepEqual(Object.keys(update), ["$setOnInsert"]);
        const insert = update.$setOnInsert;
        assert.deepEqual(filter, { name: insert.name });
        if (records.some(item => item.name === filter.name)) return { upsertedCount: 0 };
        assert.ok(insert.createdAt instanceof Date && insert.updatedAt instanceof Date);
        records.push({ _id: String(records.length), ...insert });
        return { upsertedCount: 1 };
    });
    assert.equal(await cargarCategorias(Category), 3);
    assert.deepEqual(records.slice(0, 2), existing);
    assert.deepEqual(records.map(r => r.name), ["Cultura", "Música", "Aventura", "Gastronomía", "Naturaleza"]);
    const once = structuredClone(records);
    assert.equal(await cargarCategorias(Category), 0);
    assert.deepEqual(records, once);
    assert.equal(Category.db.readyState, 0);
});

test("categorías: un fallo detiene la carga y se propaga al llamador", async () => {
    const model = { async updateOne() { throw new Error("fallo simulado"); } };
    await assert.rejects(cargarCategorias(model), /fallo simulado/);
});
