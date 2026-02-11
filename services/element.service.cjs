const { cloudinaryServices } = require('./cloudinary.service.cjs');

const cloudinaryElementUpload = async (elementBuffer) => {
  try {
    const result = await cloudinaryServices.cloudinaryElementUpload(elementBuffer);
    return {
      url: result.secure_url,
      public_id: result.public_id,
    };
  } catch (error) {
    throw new Error('Error uploading element: ' + error.message);
  }
};

const cloudinaryElementDelete = async (public_id) => {
  const deletionResult =
    await cloudinaryServices.cloudinaryElementDelete(public_id);
  return deletionResult;
};

exports.elementServices = {
  cloudinaryElementUpload,
  cloudinaryElementDelete,
};
