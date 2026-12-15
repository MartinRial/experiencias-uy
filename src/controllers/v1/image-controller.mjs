import { createImage, deleteImage } from "../../services/image-service.mjs";

export const uploadImageBase64 = async (req, res) => {
    const { secure_url, public_id } = await createImage(req.body?.file, req.user.id);
    res.status(200).json({ secure_url, public_id });
};

export const removeImage = async (req, res) => {
    const result = await deleteImage(req.params.id, req.user.id);
    res.status(200).json({ message: "Imagen eliminada con éxito", result });
};
