const Product = require('../models/Product.cjs');
const Category = require('../models/Category.cjs');
const { ApiError } = require('../errors/ApiError.cjs');
const { imageServices } = require('../services/gallary.service.cjs');
const { PricingCalculator } = require('../services/pricing.service.cjs');

const BUTTON_SIZE_MAPPER = {
  "1.00": "1 inch",
  "1.25": "1-1/4 inch",
  "2.25": "2-1/4 inch",
  "2.50": "2-1/2 inch",
  "3.00": "3 inch",
};

// addAllProducts
module.exports.addProduct = async (req, res, next) => {
  // Validate required fields
  const requiredFields = [
    // 'sku',
    'title',
    'image',
    'originalPrice',
    'price',
    'description',
    'category',
  ];

  // for (const field of requiredFields) {
  //   if (!req.body[field]) {
  //     if (field === 'children') {
  //       throw new ApiError(400, `sub category is required`);
  //     }
  //     else {
  //       throw new ApiError(400, `${field} is required`);
  //     }
  //   }

  // }

  // Validate image
  if (!req.file || !req.file.buffer) {
    return res.status(400).json({
      success: false,
      message: 'No product image provided',
    });
  }

  // Validate prices
  // if (req.body.stock < 0 || req.body.price < 0 || req.body.discount < 0) {
  //   if (req.body.price < 0) {
  //     throw new ApiError(400, 'Prices cannot be negative');
  //   }
  //   if (req.body.discount < 0) {
  //     throw new ApiError(400, 'Discount cannot be negative');
  //   }
  //   if (req.body.stock < 0) {
  //     throw new ApiError(400, 'Stock cannot be negative');
  //   }
  // }

  if (req.body.discount > req.body.originalPrice) {
    throw new ApiError(400, 'Discount cannot be greater than original price');
  }

  req.body.category = JSON.parse(req.body.category);
  req.body.backType = JSON.parse(req.body.backType);
  req.body.sizes = req.body.sizes.map(size => {
    size.name = BUTTON_SIZE_MAPPER[parseFloat(size.size).toFixed(2)]
    size.quantityRanges = JSON.parse(size.quantityRanges)
    return size;
  });

  // Validate category exists
  const categoryExists = await Category.findById(req.body.category.id);
  if (!categoryExists) {
    throw new ApiError(404, 'Category not found');
  }

  // Upload to Cloudinary
  const imageResult = await imageServices.cloudinaryImageUpload(
    req.file.buffer
  );

  const newProduct = new Product({
    ...req.body,
    image: imageResult.url, // Store Cloudinary URL
  });

  await newProduct.save();
  const { _id: productId, category } = newProduct;

  //Category update
  await Category.updateOne(
    { _id: category.id },
    { $push: { products: productId } }
  );

  res.status(201).send({
    success: true,
    message: 'Product added successfully',
  });
};

// addAllProducts
module.exports.addAllProducts = async (req, res) => {
  await Product.deleteMany();
  const result = await Product.insertMany(req.body);
  res.send({
    message: 'Products added successfully',
    result,
  });
};

// get all show products
module.exports.getShowingProducts = async (req, res, next) => {
  const result = await Product.find({ status: 'active' });
  res.json({
    success: true,
    products: result,
  });
};

// get all products
module.exports.getAllProducts = async (req, res, next) => {
  const result = await Product.find();
  console.log('res', result);
  res.status(200).json({
    success: true,
    data: result,
  });
};

// getDiscountProduct
module.exports.getDiscountProduct = async (req, res, next) => {
  const discountProducts = await Product.find({ discount: { $gt: 0 } });
  res.json({
    success: true,
    products: discountProducts,
  });
};

// getDiscountProduct
module.exports.getSingleProduct = async (req, res, next) => {
  const product = await Product.findOne({ _id: req.params.id });
  res.json(product);
};

// get related products
module.exports.getRelatedProducts = async (req, res, next) => {
  const { tags } = req.query;
  const queryTags = tags?.split(',');
  const product = await Product.find({ tags: { $in: queryTags } }).limit(4);
  res.status(200).json({
    status: true,
    product,
  });
};

// update product
exports.deleteProduct = async (req, res, next) => {
  await Product.findByIdAndDelete(req.params.id);
  res.status(200).json({
    message: 'Product delete successfully',
  });
};

exports.updateProduct = async (req, res, next) => {
  const isExist = await Product.findOne({ _id: req.params.id });

  if (!isExist) {
    throw new ApiError(404, 'Product not found !');
  }

  // Validate required fields
  const requiredFields = [
    // 'sku',
    'title',
    'image',
    'originalPrice',
    'price',
    'description',
    'category',
  ];

  // for (const field of requiredFields) {
  //   if (!req.body[field]) {
  //     if (field === 'children') {
  //       throw new ApiError(400, `sub category is required`);
  //     } else {
  //       throw new ApiError(400, `${field} is required`);
  //     }
  //   }
  // }

  // Validate prices
  // if (req.body.stock < 0 || req.body.price < 0 || req.body.discount < 0) {
  //   if (req.body.price < 0) {
  //     throw new ApiError(400, 'Prices cannot be negative');
  //   }
  //   if (req.body.discount < 0) {
  //     throw new ApiError(400, 'Discount cannot be negative');
  //   }
  //   if (req.body.stock < 0) {
  //     throw new ApiError(400, 'Stock cannot be negative');
  //   }
  // }

  if (req.body.discount > req.body.originalPrice) {
    throw new ApiError(400, 'Discount cannot be greater than original price');
  }

  req.body.category = JSON.parse(req.body.category);
  req.body.backType = JSON.parse(req.body.backType);
  req.body.sizes = req.body.sizes.map(size => {
    size.name = BUTTON_SIZE_MAPPER[parseFloat(size.size).toFixed(2)]
    size.quantityRanges = JSON.parse(size.quantityRanges)
    return size;
  });

  // Validate category exists
  const categoryExists = await Category.findById(req.body.category.id);
  if (!categoryExists) {
    throw new ApiError(404, 'Category not found');
  }

  if (req?.file?.buffer) {
    const imageResult = await imageServices.cloudinaryImageUpload(
      req.file.buffer
    );
    const result = await Product.findOneAndUpdate(
      { _id: req.params.id },
      {
        ...req.body,
        image: imageResult.url,
      },
      {
        new: true,
      }
    );

    return res.status(200).json({
      success: true,
      data: result,
    });
  }

  const result = await Product.findOneAndUpdate(
    { _id: req.params.id },
    {
      ...req.body,
    },
    {
      new: true,
    }
  );

  res.status(200).json({
    success: true,
    data: result,
  });
};

exports.getProductByElement = async (req, res, next) => {
  const result = await Product.find({ canvas_shape: req.query.canvasElement });

  res.status(200).json({
    success: true,
    data: result[0],
  });
};

exports.getPriceCalculation = async (req, res, next) => {
  const { productId, quantity, sizeId, backTypeId, templatePrice, referralCode } = req.body;
  if (!productId) {
    return res
      .status(400)
      .json({ success: false, message: 'productId is required' });
  }

  const calculation = await PricingCalculator.calculateWholesalePrice({
    productId,
    quantity,
    sizeId,
    backTypeId,
    templatePrice: templatePrice || 0,
    referralCode: referralCode || null,
  });

  res.json({
    success: true,

    baseUnitPrice: calculation.baseUnitPrice,
    lastUnitPrice: calculation.finalUnitPrice,

    templatePrice: calculation.templatePrice,
    backTypePrice: calculation.backTypePrice,

    subTotal: calculation.subtotal,
    totalAmount: calculation.total,

    totalDiscountAmount: calculation.totalDiscount,
    totalDiscountPercent: calculation.discountPercent,

    referralDiscountType: calculation.referralDiscountType,
    referralDiscountPercent: calculation.referralDiscountPercent,
    referralDiscountAmount: calculation.referralDiscountAmount,
  });
};
