import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { validateImage } from "../src/validations/validation-image.mjs";

const dataUrl = (format, data) => `data:image/${format};base64,${data.toString("base64")}`;

// Cuadros de 2x2 de distintos colores, sin generar una imagen grande en memoria.
function animation(format, frames) {
    const pixels = Buffer.alloc(12 * frames);
    for (let n = 0; n < frames; n++) pixels.fill(n * 19, n * 12, (n + 1) * 12);
    const raw = { width: 2, height: frames * 2, channels: 3, pageHeight: 2 };
    return sharp(pixels, { raw }).toFormat(format, { delay: 50 }).toBuffer();
}

test("imágenes: GIF y WebP animados pequeños se decodifican", async () => {
    for (const format of ["gif", "webp"]) {
        const file = await animation(format, 3);
        assert.equal((await sharp(file).metadata()).pages, 3);
        await validateImage(dataUrl(format, file));
    }
});

test("imágenes: se limitan los cuadros y los píxeles acumulados antes de decodificar la animación", async () => {
    await assert.rejects(validateImage(dataUrl("gif", await animation("gif", 101))), { statusCode: 413 });
    const gif = await animation("gif", 30);
    // Lienzo de 800 x 800 con 30 cuadros pequeños, 19,2 millones de píxeles al componerlos.
    gif.writeUInt16LE(800, 6);
    gif.writeUInt16LE(800, 8);
    await assert.rejects(validateImage(dataUrl("gif", gif)), { statusCode: 413 });
});

test("imágenes: el límite de tareas simultáneas libera los turnos después de procesar", async () => {
    const file = dataUrl("gif", await animation("gif", 2));
    const results = await Promise.allSettled([validateImage(file), validateImage(file), validateImage(file)]);
    assert.deepEqual(results.map(result => result.reason?.statusCode), [undefined, undefined, 429]);
    await validateImage(file);
});
