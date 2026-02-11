const mongoose = require('mongoose');
const valid = require('validator');
const { ObjectId } = mongoose.Schema.Types;

const priceTierSchema = new mongoose.Schema(
  {
    minQty: {
      type: Number,
      required: true,
      min: [1, 'minQty must be >= 1'],
    },
    unitPrice: {
      // dollars (keep consistent with product.price which is currently in dollars)
      type: Number,
      required: true,
      min: [0, "unitPrice can't be negative"],
    },
  },
  { _id: false }
);

const productSchema = mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    backType: [
      {
        name: {
          type: String,
          required: false,
        },
        price: {
          type: Number,
          required: false,
          min: [0, "Price can't be negative"],
        },
        image: {
          type: String,
          required: false,
        },
      },
    ],
    image: {
      type: String,
      required: true,
      validate: [valid.isURL, 'wrong url'],
    },
    originalPrice: {
      type: Number,
      required: true,
      min: [0, "Price can't be negative"],
    },
    price: {
      type: Number,
      required: true,
      default: 0,
      min: [0, "Price can't be negative"],
    },
    discount: {
      type: Number,
      required: false,
      default: 0,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      name: {
        type: String,
        required: true,
      },
      id: {
        type: ObjectId,
        ref: 'Category',
        required: true,
      },
    },
    canvas_shape: {
      type: String,
      enum: ['circle', 'square', 'triangle'],
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
    },
    sizes: [
      {
        name: {
          type: String,
          required: true,
        },
        price: {
          type: Number,
          required: true,
        },
        productWidth: {
          type: Number,
          required: true,
        },
        productHeight: {
          type: Number,
          required: true,
        },
        outerScaleFactorInches: {
          type: Number,
          required: true,
        },
        innerScaleFactorInches: {
          type: Number,
          required: true,
        },
      },
    ],
    // New: volume / tier pricing for this product.
    // Each tier applies when qty >= minQty. We apply the matched unitPrice to all units.
    priceTiers: {
      type: [priceTierSchema],
      default: [],
    },
    type: String,
    itemInfo: String,
    status: {
      type: String,
      default: 'active',
      enum: ['active', 'inActive'],
    },
  },
  {
    timestamps: true,
  }
);

// Sort & validate priceTiers before save
productSchema.pre('save', function (next) {
  if (!this.priceTiers || this.priceTiers.length === 0) return next();
  // sort ascending by minQty
  this.priceTiers.sort((a, b) => a.minQty - b.minQty);
  // ensure unique minQty
  for (let i = 1; i < this.priceTiers.length; i++) {
    if (this.priceTiers[i].minQty === this.priceTiers[i - 1].minQty) {
      return next(
        new Error('Duplicate price tier minQty values are not allowed')
      );
    }
  }
  next();
});

const Product = mongoose.model('Products', productSchema);
module.exports = Product;
