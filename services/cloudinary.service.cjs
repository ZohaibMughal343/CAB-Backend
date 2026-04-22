const { Cloudinary } = require('../helpers/cloudinary.helpers.cjs');
const { secret } = require('../config/secret.cjs');
const { Readable } = require('stream');

const cloudinary = Cloudinary.getInstance();

const cloudinaryImageUpload = (imageBuffer) => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      { upload_preset: secret.cloudinary_upload_preset },
      (error, result) => {
        if (error) {
          console.error('Error uploading to Cloudinary:', error);
          reject(error);
        } else {
          resolve(result);
        }
      }
    );

    const bufferStream = new Readable();
    bufferStream.push(imageBuffer);
    bufferStream.push(null);

    bufferStream.pipe(uploadStream);
  });
};

const cloudinaryJsonUpload = async (buffer) => {
  try {
    const result = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          upload_preset: secret.cloudinary_upload_preset,
          resource_type: 'raw',
        },
        (error, result) => {
          if (error) {
            console.error('Error uploading raw file to Cloudinary:', error);
            reject(error);
          } else {
            resolve(result);
          }
        }
      );

      const bufferStream = new Readable();
      bufferStream.push(buffer);
      bufferStream.push(null);
      bufferStream.pipe(uploadStream);
    });
    return {
      url: result.secure_url,
      public_id: result.public_id,
    };
  } catch (error) {
    throw new Error('Error uploading raw file: ' + error.message);
  }
};
// cloudinaryImageDelete
const cloudinaryImageDelete = async (public_id) => {
  const deletionResult = await cloudinary.uploader.destroy(public_id);
  return deletionResult;
};
// cloudinaryFontDelete
const cloudinaryFontDelete = async (public_id) => {
  const deletionResult = await cloudinary.uploader.destroy(public_id);
  return deletionResult;
};
// cloudinaryElementDelete
const cloudinaryElementDelete = async (public_id) => {
  const deletionResult = await cloudinary.uploader.destroy(public_id);
  return deletionResult;
};
const cloudinaryFontUpload = async (fontBuffer) => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      { folder: 'fonts', resource_type: 'raw' }, // Store fonts in 'fonts' folder
      (err, result) => {
        if (err) {
          reject(err);
        } else {
          resolve({
            secure_url: result.secure_url,
            public_id: result.public_id,
          });
        }
      }
    );
    const bufferStream = new Readable();
    bufferStream.push(fontBuffer);
    bufferStream.push(null);

    bufferStream.pipe(uploadStream);
    // streamifier.createReadStream(buffer).pipe(uploadStream);
  });
};
const cloudinaryElementUpload = (elementBuffer) => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      { folder: 'elements', resource_type: 'image' },
      (error, result) => {
        if (error) {
          console.error('Error uploading to Cloudinary:', error);
          reject(error);
        } else {
          resolve(result);
        }
      }
    );

    const bufferStream = new Readable();
    bufferStream.push(elementBuffer);
    bufferStream.push(null);

    bufferStream.pipe(uploadStream);
  });
};

exports.cloudinaryServices = {
  cloudinaryImageUpload,
  cloudinaryImageDelete,
  cloudinaryJsonUpload,
  cloudinaryFontUpload,
  cloudinaryFontDelete,
  cloudinaryElementUpload,
  cloudinaryElementDelete,
};
