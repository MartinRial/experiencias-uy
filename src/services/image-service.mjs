import { randomBytes } from "node:crypto";
import cloudinary from "../config/cloudinary-config.mjs";
import { createError } from "../error/error-utils.mjs";
import experiences from "../repositories/experience-repository.mjs";
import { validateImage } from "../validations/validation-image.mjs";

const IMAGE_ID = /^experiencias_uy\/([a-f0-9]{24})\/[a-f0-9]{32}$/;

function matchesCreatorPath(publicId, creatorId) {
    const match = IMAGE_ID.exec(publicId);
    return match !== null && match[1] === creatorId;
}

// Una asociación y un borrado del mismo creador no pueden intercalarse en este proceso.
const activeWriters = new Set();

async function withImageWrite(creatorId, write) {
    if (activeWriters.has(creatorId)) {
        throw createError("Hay otra operación de imágenes en curso. Vuelve a intentarlo", 409);
    }
    activeWriters.add(creatorId);
    try {
        return await write();
    } finally {
        activeWriters.delete(creatorId);
    }
}

async function ownedImages(publicIds, creatorId) {
    let resources;
    try {
        const response = await cloudinary.api.resources_by_ids(publicIds, {
            resource_type: "image",
            context: true,
        });
        resources = response.resources;
    } catch {
        throw createError("No se pudo verificar la propiedad de las imágenes", 502);
    }
    const images = new Map(resources.map(image => [image.public_id, image]));
    for (const id of publicIds) {
        const image = images.get(id);
        if (!image) throw createError("Imagen no encontrada", 404);
        if (image.context?.custom?.creator_id !== creatorId) {
            throw createError("La imagen no pertenece al creador autenticado", 403);
        }
    }
    return images;
}

export async function saveWithImages(creatorId, images, previous, save) {
    if (!images?.length) return save();
    const cloud = cloudinary.config().cloud_name;
    const base = `https://res.cloudinary.com/${cloud}/image/upload/`;
    const requested = new Map();
    const existing = new Set(previous);
    for (const url of images) {
        // Solo se puede conservar una URL antigua si ya estaba en esta experiencia.
        if (!url.includes("/experiencias_uy/") && existing.delete(url)) continue;
        const path = cloud && url.startsWith(base) ? url.slice(base.length) : "";
        const publicId = /^v\d+\/(.+)\.(?:jpe?g|png|webp|gif)$/.exec(path)?.[1];
        if (!matchesCreatorPath(publicId, creatorId) || requested.has(publicId)) {
            throw createError("La imagen debe provenir de una subida del creador", 400);
        }
        requested.set(publicId, url);
        if (requested.size > 5) throw createError("Se permiten hasta 5 imágenes por experiencia", 400);
    }
    if (!requested.size) return save();
    return withImageWrite(creatorId, async () => {
        const owned = await ownedImages([...requested.keys()], creatorId);
        for (const [key, url] of requested) {
            if (owned.get(key).secure_url !== url) throw createError("URL de imagen inválida", 400);
        }
        return save();
    });
}

export const createImage = async (file, creatorId) => {
    if (typeof creatorId !== "string" || !/^[a-f0-9]{24}$/.test(creatorId)) {
        throw createError("Creador inválido", 403);
    }
    await validateImage(file);
    const publicId = `experiencias_uy/${creatorId}/${randomBytes(16).toString("hex")}`;
    try {
        return await cloudinary.uploader.upload(file, {
            resource_type: "image",
            allowed_formats: ["jpg", "png", "webp", "gif"],
            public_id: publicId,
            context: { creator_id: creatorId },
            overwrite: false,
        });
    } catch {
        throw createError("Error al subir la imagen", 502);
    }
};

export const deleteImage = async (publicId, creatorId) => {
    if (!matchesCreatorPath(publicId, creatorId)) {
        throw createError("No tienes permiso para eliminar esta imagen", 403);
    }

    return withImageWrite(creatorId, async () => {
        await ownedImages([publicId], creatorId);
        if (await experiences.usesImage(publicId)) {
            throw createError("La imagen está asociada a una experiencia", 409);
        }
        let result;
        try {
            result = await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
        } catch {
            throw createError("Error al borrar la imagen", 502);
        }
        if (result?.result === "not found") throw createError("Imagen no encontrada", 404);
        if (result?.result !== "ok") throw createError("Error al borrar la imagen", 502);
        return result;
    });
};
