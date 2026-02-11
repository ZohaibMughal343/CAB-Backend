const ImageGallary = require('../models/ImageGallary.cjs');
const multer = require('multer');
const upload = multer();
const { imageServices } = require('../services/gallary.service.cjs');
const { cloudinaryServices } = require('../services/cloudinary.service.cjs');

module.exports.getImages = async (req, res) => {
  const image = await ImageGallary.find();
  return res.status(200).send({
    success: true,
    imageGallary: image,
  });
};

module.exports.uploadImages = async (req, res, next) => {
  const uploadData = { ...req.body };
  uploadData.image_tags = JSON.parse(uploadData.image_tags || '[]');

  // Validate image_name
  if (!uploadData.image_name) {
    return res.status(400).json({
      success: false,
      message: 'Image name is required',
    });
  }

  // Validate file presence
  if (!req.file || !req.file.buffer) {
    return res.status(400).json({
      success: false,
      message: 'No image file provided',
    });
  }

  if (!uploadData.image_tags) {
    return res.status(400).json({
      success: false,
      message: 'Image tag is required',
    });
  }

  // Upload to Cloudinary
  const imageResult = await imageServices.cloudinaryImageUpload(
    req.file.buffer
  );

  // Create new ImageGallary document
  const newImage = new ImageGallary({
    image_name: uploadData.image_name,
    image: imageResult.url, // Store Cloudinary URL
    image_tags: uploadData.image_tags,
    public_id: imageResult.public_id, // Store public_id if model supports it
  });

  await newImage.save();

  res.status(200).json({
    success: true,
    message: 'Image uploaded successfully',
    imageGallery: {
      ...newImage.toObject(),
      public_id: imageResult.public_id, // Include public_id in response
    },
  });
};

//updateImage function
module.exports.updateImage = async (req, res) => {
  const { id } = req.params; // Get _id from URL
  const updateData = { ...req.body }; // image_name from body
  updateData.image_tags = JSON.parse(updateData.image_tags || '[]');

  // Validate image document exists
  const existingImage = await ImageGallary.findById(id);
  if (!existingImage) {
    return res.status(404).json({
      success: false,
      message: 'Image not found',
    });
  }

  // Handle new image file upload
  if (req.file && req.file.buffer) {
    // Delete old image from Cloudinary if public_id exists
    if (existingImage.public_id) {
      try {
        await cloudinaryServices.cloudinaryImageDelete(existingImage.public_id);
        console.log(
          'Deleted old image from Cloudinary:',
          existingImage.public_id
        );
      } catch (deleteError) {
        console.error('Error deleting old image:', deleteError);
        // Continue with update even if deletion fails (optional)
      }
    }

    // Upload new image
    const imageResult = await imageServices.cloudinaryImageUpload(
      req.file.buffer
    );
    updateData.image = imageResult.url;
    updateData.public_id = imageResult.public_id;
  }

  // Update image_name if provided
  if (updateData.image_name) {
    existingImage.image_name = updateData.image_name;
  }

  // Update image fields if new image was uploaded
  if (updateData.image) {
    existingImage.image = updateData.image;
    existingImage.public_id = updateData.public_id;
  }
  // Update image tags if provided
  if (updateData.image_tags) {
    existingImage.image_tags = updateData.image_tags;
  }

  // Save updated document
  await existingImage.save();

  res.status(200).json({
    success: true,
    imageGallery: existingImage.toObject(),
  });
};

//  DeleteImage
module.exports.deleteImage = async (req, res) => {
  const { id } = req.params;

  // Find the image document
  const image = await ImageGallary.findById(id);
  if (!image) {
    return res.status(404).json({
      success: false,
      message: 'Image not found',
    });
  }

  // Delete from Cloudinary if public_id exists
  if (image.public_id) {
    try {
      await cloudinaryServices.cloudinaryImageDelete(image.public_id);
      console.log('Deleted image from Cloudinary:', image.public_id);
    } catch (deleteError) {
      console.error('Error deleting image from Cloudinary:', deleteError);
      // Continue with MongoDB deletion even if Cloudinary fails
    }
  }

  // Delete from MongoDB
  await ImageGallary.findByIdAndDelete(id);

  res.status(200).json({
    success: true,
    message: 'Image deleted successfully',
  });
};
exports.getSingleImage = async (req, res, next) => {
  const imageItem = await ImageGallary.findById(req.params.id);
  res.status(200).json(imageItem);
};
