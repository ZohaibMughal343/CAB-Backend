const ElementCategory = require('../models/ElementCategory.cjs');
const { ApiError } = require('../errors/ApiError.cjs');

// Create element category
exports.createElementCategory = async (req, res, next) => {
  const { name } = req.body;

  const elementCategory = await ElementCategory.create({
    name,
    // description
  });

  res.status(201).json({
    success: true,
    result: elementCategory,
  });
};

// Get all element categories
exports.getAllElementCategories = async (req, res, next) => {
  const elementCategories = await ElementCategory.find();

  res.status(200).json({
    success: true,
    count: elementCategories.length,
    result: elementCategories,
  });
};

// Get single element category
exports.getElementCategory = async (req, res, next) => {
  const elementCategory = await ElementCategory.findById(req.params.id);

  if (!elementCategory) {
    return next(new ApiError(404, 'Element category not found'));
  }

  res.status(200).json({
    success: true,
    result: elementCategory,
  });
};

// Update element category
exports.updateElementCategory = async (req, res, next) => {
  const elementCategory = await ElementCategory.findByIdAndUpdate(
    req.params.id,
    req.body,
    {
      new: true,
      runValidators: true,
    }
  );

  if (!elementCategory) {
    return next(new ApiError(404, 'Element category not found'));
  }

  res.status(200).json({
    success: true,
    result: elementCategory,
  });
};

// Delete element category
exports.deleteElementCategory = async (req, res, next) => {
  const elementCategory = await ElementCategory.findByIdAndDelete(req.params.id);

  if (!elementCategory) {
    return next(new ApiError(404, 'Element category not found'));
  }

  res.status(200).json({
    success: true,
    message: 'Element category deleted successfully',
  });
};
