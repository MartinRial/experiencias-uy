import sharp from "sharp";
import { createError } from "../error/error-utils.mjs";

// 8 MiB en binario caben en el límite de 12 MiB de JSON al codificar en Base64.
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_PIXELS = 16_777_216;
const MAX_FRAMES = 100;
const MAX_SIDE = 8192;
const MAX_VALIDATIONS = 2;
let activeValidations = 0;
const DATA_URL = /^data:image\/(jpeg|png|webp|gif);base64,/;

// El lector PNG puede exponer solo el primer cuadro de APNG.
function isStaticPng(bytes) {
    for (let offset = 8; offset + 12 <= bytes.length; offset += 12 + bytes.readUInt32BE(offset)) {
        const type = bytes.toString("latin1", offset + 4, offset + 8);
        if (type === "acTL") return false;
        if (type === "IDAT") return true;
    }
    return false;
}

// Un decodificador puede leer todos los píxeles aunque falte el final del archivo.
function validContainer(bytes, format) {
    if (bytes.length < 12) return false;
    switch (format) {
        case "jpeg":
            return bytes.readUInt16BE(0) === 0xffd8 && bytes.readUInt16BE(bytes.length - 2) === 0xffd9;
        case "png":
            return bytes.toString("hex", 0, 8) === "89504e470d0a1a0a"
                && isStaticPng(bytes)
                && bytes.subarray(-12).toString("hex") === "0000000049454e44ae426082"; // IEND
        case "gif":
            return ["GIF87a", "GIF89a"].includes(bytes.toString("latin1", 0, 6)) && bytes.at(-1) === 0x3b;
        case "webp":
            return bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP"
                && bytes.readUInt32LE(4) === bytes.length - 8;
        default:
            return false;
    }
}

function decodeBase64(file) {
    const header = typeof file === "string" && DATA_URL.exec(file);
    if (!header) {
        throw createError("Se requiere una imagen JPEG, PNG, WebP o GIF en Base64", 400);
    }

    const encoded = file.slice(header[0].length);
    if (encoded.length > 4 * Math.ceil(MAX_BYTES / 3)) {
        throw createError("La imagen supera los 8 MiB", 413);
    }

    const bytes = Buffer.from(encoded, "base64");
    if (bytes.length > MAX_BYTES) {
        throw createError("La imagen supera los 8 MiB", 413);
    }
    // Buffer.from tolera caracteres ajenos a Base64 y relleno incorrecto.
    if (!bytes.length || bytes.toString("base64") !== encoded) {
        throw createError("Contenido Base64 inválido", 400);
    }
    if (!validContainer(bytes, header[1])) {
        throw createError("El contenido no coincide con el formato de imagen declarado", 400);
    }
    return { bytes, format: header[1] };
}

export async function validateImage(file) {
    if (activeValidations >= MAX_VALIDATIONS) {
        throw createError("Hay otras imágenes procesándose. Vuelve a intentarlo", 429);
    }
    activeValidations++;
    try {
        const { bytes, format } = decodeBase64(file);
        const options = { limitInputPixels: MAX_PIXELS, failOn: "warning" };
        // Leer primero un solo cuadro. Con animated:true la altura ya incluiría todos.
        const info = await sharp(bytes, options).metadata();
        const { width, height, pages = 1, depth } = info;
        if (info.format !== format || !["uchar", "ushort"].includes(depth)) {
            throw createError("Formato de imagen inválido", 400);
        }
        // Hasta 64 MiB de píxeles RGBA por validación, incluyendo muestras de 16 bits.
        const samples = width * height * pages * (depth === "ushort" ? 2 : 1);
        if (width > MAX_SIDE || height > MAX_SIDE || pages > MAX_FRAMES || samples > MAX_PIXELS) {
            throw createError("La imagen excede el límite de dimensiones o cuadros", 413);
        }
        // Decodificar todo el contenido sin el coste de calcular histogramas y estadísticas.
        await sharp(bytes, { ...options, animated: true })
            .timeout({ seconds: 5 }).greyscale().raw().toBuffer();
    } catch (error) {
        if (error.statusCode) throw error;
        throw createError("Contenido de imagen inválido o dimensiones excesivas", 400);
    } finally {
        activeValidations--;
    }
}
