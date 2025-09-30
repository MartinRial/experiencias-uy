import experienceRepository from "../../repositories/experience-repository.mjs";

export const createExperience = async (req, res) => {
    try {
        const experience = await experienceRepository.createExperience(req.body);
        return res.status(201).json(experience);
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};
