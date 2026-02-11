const { cloudinaryServices } = require('./cloudinary.service.cjs');

const cloudinaryFontUpload = async (fontBuffer) => {
  try {
    const result = await cloudinaryServices.cloudinaryFontUpload(fontBuffer);
    return {
      url: result.secure_url,
      public_id: result.public_id,
    };
  } catch (error) {
    throw new Error('Error uploading font: ' + error.message);
  }
};
const cloudinaryFontDelete = async (public_id) => {
  const deletionResult =
    await cloudinaryServices.cloudinaryFontDelete(public_id);
  return deletionResult;
};

exports.fontServices = {
  cloudinaryFontUpload,
  cloudinaryFontDelete,
};
