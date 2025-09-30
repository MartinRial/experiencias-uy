import Experience from '../../model/experience.mjs';

const ExperienceMongoRepository = {

async createExperience(data) {
    try {
        const experience = new Experience(data);
        return await experience.save();
    } catch (error) {
      console.log('Error creating experience: ' + error.message);
    }


}

}


export default ExperienceMongoRepository;