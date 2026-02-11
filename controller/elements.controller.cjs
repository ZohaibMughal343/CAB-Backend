const Element = require('../models/Element.cjs');
const multer = require('multer');
const { ApiError } = require('../errors/ApiError.cjs');
const { elementServices } = require('../services/element.service.cjs');
const { cloudinaryServices } = require('../services/cloudinary.service.cjs');
const upload = multer();

exports.getSingleElement = async (req, res, next) => {
  try {
    const elementItem = await Element.findById(req.params.id);
    res.status(200).json(elementItem);
  } catch (error) {
    console.log(error);
    next(error);
  }
};
exports.getElements = async (req, res) => {
  try {
    const element = await Element.find();
    return res.status(200).send({
      success: true,
      element: element,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: ' element is not found',
    });
  }
};
module.exports.uploadElement = async (req, res) => {
  let uploadedAssetPublicId = null;

  try {
    const uploadData = { ...req.body };
    uploadData.element_tags = JSON.parse(uploadData.element_tags || '[]');

    if (!req.file || !req.file.buffer) {
      return res.status(400).json({
        success: false,
        message: 'No element file provided',
      });
    }
    if (!uploadData.element_name) {
      return res.status(400).json({
        success: false,
        message: 'Element name is required',
      });
    }
    if (!uploadData.category) {
      return res.status(400).json({
        success: false,
        message: 'Template category is required',
      });
    }
    if (!uploadData.element_tags) {
      return res.status(400).json({
        success: false,
        message: 'Element tag is required',
      });
    }

    // Upload to Cloudinary
    const elementResult = await elementServices.cloudinaryElementUpload(
      req.file.buffer
    );
    uploadedAssetPublicId = elementResult.public_id;

    // Save to MongoDB
    const newElement = new Element({
      elementCategoryId: uploadData.category,
      element_name: uploadData.element_name,
      element: elementResult.url, // Store URL as string per model
      element_file: elementResult.url, // Store original file name
      element_tags: uploadData.element_tags,
      // element_file: req.file.originalname,
      public_id: elementResult.public_id, // Include public_id if needed, even if not in model
    });
    await newElement.save();

    res.status(200).json({
      success: true,
      elements: newElement.toObject({
        transform: (doc, ret) => {
          delete ret._id; // Remove _id field
          delete ret.__v; // Remove __v field
          return ret;
        }
      })
    });
  } catch (error) {
    console.error('Cloudinary upload error:', error);

    // 🧹 Cleanup Cloudinary if MongoDB fails Saga Compansating Pattren
    if (uploadedAssetPublicId) {
      try {
        await elementServices.cloudinaryElementDelete(uploadedAssetPublicId);
      } catch (error) {
        throw new ApiError(500, error.message || 'Element Upload Cleanup Failed');
      }
    }

    res.status(500).json({
      success: false,
      message: error.message || 'An unexpected error occurred during element uploading',
    });
  }
};
//update
module.exports.updateElement = async (req, res) => {
  try {
    const { id } = req.params; // Get _id from URL
    const updateData = { ...req.body }; // elementname from body
    updateData.element_tags = JSON.parse(updateData.element_tags || '[]');

    // Validate element document exists
    const existingElement = await Element.findById(id);
    if (!existingElement) {
      return res.status(404).json({
        success: false,
        message: 'Element not found',
      });
    }

    // Handle new element file upload
    if (req.file && req.file.buffer) {
      // Delete old element from Cloudinary if public_id exists
      if (existingElement.public_id) {
        try {
          await cloudinaryServices.cloudinaryElementDelete(
            existingElement.public_id
          );
          console.log(
            'Deleted old element from Cloudinary:',
            existingElement.public_id
          );
        } catch (deleteError) {
          console.error('Error deleting old element:', deleteError);
          // Continue with update even if deletion fails (optional)
        }
      }

      // Upload new element
      const elementResult = await elementServices.cloudinaryElementUpload(
        req.file.buffer
      );
      updateData.element = elementResult.url;
      updateData.public_id = elementResult.public_id;
      updateData.element_file = req.file.originalname;
    }

    // Update element_name if provided
    if (updateData.element_name) {
      existingElement.element_name = updateData.element_name;
    }

    // Update element fields if new Element was uploaded
    if (updateData.element) {
      existingElement.element = updateData.element;
      existingElement.public_id = updateData.public_id;
      existingElement.element_file = updateData.element_file;
    }
    // Update element category if provided
    if (updateData.category) {
      existingElement.elementCategoryId = updateData.category;
    }
    // Update element tags if provided
    if (updateData.element_tags) {
      existingElement.element_tags = updateData.element_tags;
    }

    // Save updated document
    await existingElement.save();

    res.status(200).json({
      success: true,
      elements: existingElement.toObject(),
    });
  } catch (error) {
    console.error('Element update error:', error);
    res.status(500).json({
      success: false,
      message: 'Element update failed: ' + error.message,
    });
  }
};
//  DeleteElement
module.exports.deleteElement = async (req, res) => {
  try {
    const { id } = req.params;

    // Find the font document
    const element = await Element.findById(id);
    if (!element) {
      return res.status(404).json({
        success: false,
        message: 'element not found',
      });
    }

    // Delete from Cloudinary if public_id exists
    if (element.public_id) {
      try {
        await cloudinaryServices.cloudinaryFontDelete(element.public_id);
        console.log('Deleted element from Cloudinary:', element.public_id);
      } catch (deleteError) {
        console.error('Error deleting element from Cloudinary:', deleteError);
        // Continue with MongoDB deletion even if Cloudinary fails
      }
    }

    // Delete from MongoDB
    await Element.findByIdAndDelete(id);

    res.status(200).json({
      success: true,
      message: 'element deleted successfully',
    });
  } catch (error) {
    console.error('element deletion error:', error);
    res.status(500).json({
      success: false,
      message: 'element deletion failed: ' + error.message,
    });
  }
};
