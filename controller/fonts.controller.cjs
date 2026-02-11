const Font = require('../models/Fonts.cjs');
const { fontServices } = require('../services/font.service.cjs');
const { cloudinaryServices } = require('../services/cloudinary.service.cjs');
module.exports.getFont = async (req, res) => {
  const font = await Font.find();
  if (font) {
    res.status(201).json({
      success: true,
      font: font,
    });
  }
};
exports.getSingleFont = async (req, res, next) => {
  const fontItem = await Font.findById(req.params.id);
  res.status(200).json(fontItem);
};
module.exports.uploadFont = async (req, res) => {
  const uploadData = { ...req.body };
  uploadData.font_tags = JSON.parse(uploadData.font_tags || '[]');

  // Validate inputs
  if (!req.file || !req.file.buffer) {
    return res.status(400).json({
      success: false,
      message: 'No font file provided',
    });
  }

  if (!uploadData.font_name) {
    return res.status(400).json({
      success: false,
      message: 'Font name is required',
    });
  }

  if (!uploadData.font_tags) {
    return res.status(400).json({
      success: false,
      message: 'Font tag is required',
    });
  }

  // Upload to Cloudinary
  const fontResult = await fontServices.cloudinaryFontUpload(req.file.buffer);

  // Save to MongoDB
  const newFont = new Font({
    font_name: uploadData.font_name,
    font: fontResult.url,
    font_file: req.file.originalname,
    font_tags: uploadData.font_tags,
    public_id: fontResult.public_id,
  });
  await newFont.save();

  res.status(200).json({
    success: true,
    font: newFont.toObject(),
  });
};

module.exports.updateFont = async (req, res) => {
  const { id } = req.params; // Get _id from URL
  const updateData = { ...req.body }; // fontname from body
  updateData.font_tags = JSON.parse(updateData.font_tags || '[]');

  // Validate font document exists
  const existingFont = await Font.findById(id);
  if (!existingFont) {
    return res.status(404).json({
      success: false,
      message: 'Font not found',
    });
  }

  // Handle new font file upload
  if (req.file && req.file.buffer) {
    // Delete old font from Cloudinary if public_id exists
    if (existingFont.public_id) {
      try {
        await cloudinaryServices.cloudinaryFontDelete(existingFont.public_id);
        console.log(
          'Deleted old font from Cloudinary:',
          existingFont.public_id
        );
      } catch (deleteError) {
        console.error('Error deleting old font:', deleteError);
        // Continue with update even if deletion fails (optional)
      }
    }

    // Upload new font
    const fontResult = await fontServices.cloudinaryFontUpload(req.file.buffer);
    updateData.font = fontResult.url;
    updateData.public_id = fontResult.public_id;
  }

  // Update fontname if provided
  if (updateData.font_name) {
    existingFont.font_name = updateData.font_name;
  }

  // Update font fields if new font was uploaded
  if (updateData.font_file) {
    existingFont.font_file = updateData.font_file;
  }

  // Update font tags if provided
  if (updateData.font_tags) {
    existingFont.font_tags = updateData.font_tags;
  }

  // Save updated document
  await existingFont.save();

  res.status(200).json({
    success: true,
    Font: existingFont.toObject(),
  });
};

//  DeleteFont
module.exports.deleteFont = async (req, res) => {
  const { id } = req.params;

  // Find the font document
  const font = await Font.findById(id);
  if (!font) {
    return res.status(404).json({
      success: false,
      message: 'font not found',
    });
  }

  // Delete from Cloudinary if public_id exists
  if (font.public_id) {
    try {
      await cloudinaryServices.cloudinaryFontDelete(font.public_id);
      console.log('Deleted font from Cloudinary:', font.public_id);
    } catch (deleteError) {
      console.error('Error deleting font from Cloudinary:', deleteError);
      // Continue with MongoDB deletion even if Cloudinary fails
    }
  }

  // Delete from MongoDB
  await Font.findByIdAndDelete(id);

  res.status(200).json({
    success: true,
    message: 'Font deleted successfully',
  });
};
