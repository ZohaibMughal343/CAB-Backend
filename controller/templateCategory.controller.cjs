const TemplateCategory = require('../models/TemplateCategory.cjs');
const { ApiError } = require('../errors/ApiError.cjs');

// Create template category
exports.createTemplateCategory = async (req, res, next) => {
  const { name } = req.body;

  const templateCategory = await TemplateCategory.create({
    name,
    // description
  });

  res.status(201).json({
    success: true,
    result: templateCategory,
  });
};

// Get all template categories
exports.getAllTemplateCategories = async (req, res, next) => {
  const templateCategories = await TemplateCategory.find();

  res.status(200).json({
    success: true,
    count: templateCategories.length,
    result: templateCategories,
  });
};

// Get single template category
exports.getTemplateCategory = async (req, res, next) => {
  const templateCategory = await TemplateCategory.findById(req.params.id);

  if (!templateCategory) {
    return next(new ApiError(404, 'Template category not found'));
  }

  res.status(200).json({
    success: true,
    result: templateCategory,
  });
};

// Update template category
exports.updateTemplateCategory = async (req, res, next) => {
  const templateCategory = await TemplateCategory.findByIdAndUpdate(
    req.params.id,
    req.body,
    {
      new: true,
      runValidators: true,
    }
  );

  if (!templateCategory) {
    return next(new ApiError(404, 'Template category not found'));
  }

  res.status(200).json({
    success: true,
    result: templateCategory,
  });
};

// Delete template category
exports.deleteTemplateCategory = async (req, res, next) => {
  const templateCategory = await TemplateCategory.findByIdAndDelete(
    req.params.id
  );

  if (!templateCategory) {
    return next(new ApiError(404, 'Template category not found'));
  }

  res.status(200).json({
    success: true,
    message: 'Template category deleted successfully',
  });
};
