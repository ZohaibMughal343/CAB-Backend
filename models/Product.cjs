const mongoose = require('mongoose');
const valid = require('validator');
const { ObjectId } = mongoose.Schema.Types;

const quantityRangeSchema = new mongoose.Schema(
  {
    minQuantity: {
      type: Number,
      required: [true, 'minQuantity is required'],
      min: [1, 'minQuantity must be at least 1'],
      validate: {
        validator: Number.isInteger,
        message: 'minQuantity must be an integer',
      },
    },
    maxQuantity: {
      type: Number,
      required: [true, 'maxQuantity is required'],
      min: [1, 'maxQuantity must be at least 1'],
      validate: [
        {
          validator: Number.isInteger,
          message: 'maxQuantity must be an integer',
        },
        {
          validator: function (value) {
            return value >= this.minQuantity;
          },
          message: 'maxQuantity must be greater than or equal to minQuantity',
        },
      ],
    },
    discountPercent: {
      type: Number,
      required: [true, 'discountPercent is required'],
      min: [0, 'discountPercent cannot be negative'],
      max: [100, 'discountPercent cannot exceed 100'],
    },
  },
  { _id: false }
);

const sizeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Size name is required'],
      trim: true,
    },
    size: {
      type: Number,
      required: [true, 'Size value is required'],
      min: [0, 'Size cannot be negative'],
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
    },
    productWidth: {
      type: Number,
      required: [true, 'Product width is required'],
      min: [0, 'Product width cannot be negative'],
    },
    productHeight: {
      type: Number,
      required: [true, 'Product height is required'],
      min: [0, 'Product height cannot be negative'],
    },
    outerScaleFactorInches: {
      type: Number,
      required: [true, 'Outer scale factor is required'],
      min: [0, 'Outer scale factor cannot be negative'],
    },
    innerScaleFactorInches: {
      type: Number,
      required: [true, 'Inner scale factor is required'],
      min: [0, 'Inner scale factor cannot be negative'],
    },
    quantityRanges: {
      type: [quantityRangeSchema],
      required: [true, 'At least one quantity range is required'],
      validate: {
        validator: function (ranges) {
          if (!ranges || ranges.length === 0) return false;

          // Check for overlapping ranges
          const sorted = [...ranges].sort((a, b) => a.minQuantity - b.minQuantity);
          for (let i = 1; i < sorted.length; i++) {
            if (sorted[i].minQuantity <= sorted[i - 1].maxQuantity) {
              return false; // Overlap detected
            }
          }
          return true;
        },
        message: 'Quantity ranges cannot overlap and must have at least one range',
      },
    },
  },
  { _id: true }
);

const backTypeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      trim: true,
    },
    price: {
      type: Number,
      min: [0, 'Price cannot be negative'],
    },
    image: {
      type: String,
      validate: {
        validator: function (v) {
          return !v || valid.isURL(v);
        },
        message: 'Invalid URL format',
      },
    },
  },
  { _id: true }
);

const productSchema = mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
    },
    backType: [backTypeSchema],
    image: {
      type: String,
      required: [true, 'Image is required'],
      validate: [valid.isURL, 'Invalid image URL'],
    },
    originalPrice: {
      type: Number,
      required: [true, 'Original price is required'],
      min: [0, 'Original price cannot be negative'],
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      default: 0,
      min: [0, 'Price cannot be negative'],
    },
    discount: {
      type: Number,
      default: 0,
      min: [0, 'Discount cannot be negative'],
      max: [100, 'Discount cannot exceed 100%'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
    },
    category: {
      name: {
        type: String,
        required: [true, 'Category name is required'],
      },
      id: {
        type: ObjectId,
        ref: 'Category',
        required: [true, 'Category ID is required'],
      },
    },
    canvas_shape: {
      type: String,
      enum: {
        values: ['circle', 'square', 'triangle'],
        message: '{VALUE} is not a valid canvas shape',
      },
      required: [true, 'Canvas shape is required'],
    },
    sizes: {
      type: [sizeSchema],
      required: [true, 'At least one size is required'],
      validate: {
        validator: function (sizes) {
          return sizes && sizes.length > 0;
        },
        message: 'At least one size must be defined',
      },
    },
    type: String,
    itemInfo: String,
    status: {
      type: String,
      default: 'active',
      enum: {
        values: ['active', 'inActive'],
        message: '{VALUE} is not a valid status',
      },
    },
  },
  {
    timestamps: true,
  }
);

// Validate price logic before save
productSchema.pre('save', function (next) {
  // Ensure price is less than or equal to originalPrice
  if (this.price > this.originalPrice) {
    return next(new Error('Price cannot exceed original price'));
  }

  // Validate discount calculation
  if (this.discount > 0) {
    const expectedPrice = this.originalPrice * (1 - this.discount / 100);
    if (Math.abs(this.price - expectedPrice) > 0.01) {
      return next(new Error('Price does not match discount calculation'));
    }
  }

  next();
});

const Product = mongoose.model('Products', productSchema);
module.exports = Product;