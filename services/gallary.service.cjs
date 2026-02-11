const { cloudinaryServices } = require('./cloudinary.service.cjs');

const cloudinaryImageUpload = async (imageBuffer) => {
  try {
    const result = await cloudinaryServices.cloudinaryImageUpload(imageBuffer);
    return {
      url: result.secure_url,
      public_id: result.public_id,
    };
  } catch (error) {
    throw new Error('Error uploading image: ' + error.message);
  }
};

const cloudinaryImageDelete = async (public_id) => {
  const deletionResult =
    await cloudinaryServices.cloudinaryImageDelete(public_id);
  return deletionResult;
};

exports.imageServices = {
  cloudinaryImageUpload,
  cloudinaryImageDelete,
};
