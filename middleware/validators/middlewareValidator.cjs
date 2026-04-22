const { body, param, validationResult, query } = require('express-validator');
const validator = require('validator');
const sanitizeHtml = require('sanitize-html');

// Helper to check for plain objects
function isPlainObject(obj) {
  return !!obj && typeof obj === 'object' && !Array.isArray(obj);
}
function metadataShapeValidator(
  value,
  { maxDepth = 3, maxKeys = 100, maxStringLen = 1000 } = {}
) {
  if (value === undefined || value === null) return true;
  if (!isPlainObject(value)) {
    throw new Error('Metadata must be a JSON object.');
  }

  let keyCount = 0;
  function walk(node, depth) {
    if (depth > maxDepth)
      throw new Error(`Metadata nesting is deeper than allowed (${maxDepth}).`);
    if (Array.isArray(node)) {
      if (node.length > 1000) throw new Error('Metadata arrays are too large.');
      for (const item of node) walk(item, depth + 1);
      return;
    }
    if (isPlainObject(node)) {
      const keys = Object.keys(node);
      keyCount += keys.length;
      if (keyCount > maxKeys)
        throw new Error(`Metadata contains too many keys (max ${maxKeys}).`);
      for (const k of keys) {
        if (typeof k !== 'string')
          throw new Error('Metadata keys must be strings.');
        const v = node[k];
        if (typeof v === 'string' && v.length > maxStringLen) {
          throw new Error(
            `Metadata string values must be under ${maxStringLen} characters.`
          );
        }
        if (typeof v === 'object' && v !== null) walk(v, depth + 1);
      }
      return;
    }
    // primitives are fine (number, boolean, null, string already checked)
  }

  walk(value, 1);
  return true;
}

function sanitizeComment(comment) {
  if (comment === undefined || comment === null) return comment;
  if (sanitizeHtml) {
    // allow no tags — strip all HTML
    return sanitizeHtml(comment, {
      allowedTags: [],
      allowedAttributes: {},
    }).trim();
  }
  // Fallback: escape <, >, & and quotes
  return String(comment)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .trim();
}
class MiddlewareValidator {
  // Handle validation results
  static handleValidationErrors(req, res, next) {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array().map((error) => ({
          field: error.path,
          message: error.msg,
          value: error.value,
        })),
      });
    }
    next();
  }

  static validateFeedbackQuery() {
    return [
      query('page').optional().isInt({ min: 1 }).toInt(),
      query('limit').optional().isInt({ min: 1, max: 200 }).toInt(),
      query('rating').optional().isInt({ min: 0, max: 5 }).toInt(),
      query('email').optional().isEmail().normalizeEmail(),
      query('sort').optional().isString().trim().escape(),
      this.handleValidationErrors,
    ];
  }

  // Common field validators
  static validateName(field = 'name') {
    return body(field)
      .trim()
      .isLength({ min: 2, max: 50 })
      .withMessage(`${field} must be between 2 and 50 characters`)
      .matches(/^[a-zA-Z0-9\s]+$/)
      .withMessage(`${field} can only contain letters, digits and spaces`);
  }

  static validateEmail(field = 'email') {
    return body(field)
      .trim()
      .toLowerCase()
      .isEmail()
      .withMessage('Please enter a valid email address')
      .normalizeEmail();
  }

  static validatePhone(field = 'phone', required = false) {
    const validation = body(field).trim();
    if (required) {
      validation.notEmpty().withMessage('Phone number is required');
    }
    return validation.custom((value) => {
      if (!value && !required) return true;
      if (!validator.isMobilePhone(value, 'any', { strictMode: false })) {
        throw new Error('Please enter a valid phone number');
      }
      return true;
    });
  }

  static validatePassword(field = 'password', required = true) {
    const validation = body(field);
    if (required) {
      validation.notEmpty().withMessage('Password is required');
    }
    return validation
      .isLength({ min: 8 })
      .withMessage('Password must be at least 8 characters long')
      .custom((value) => {
        if (!value && !required) return true;
        if (
          !validator.isStrongPassword(value, {
            minLength: 8,
            minLowercase: 1,
            minUppercase: 1,
            minNumbers: 1,
            minSymbols: 1,
          })
        ) {
          throw new Error(
            'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'
          );
        }
        return true;
      });
  }

  static validateAddress(field = 'address') {
    return body(field)
      .optional()
      .trim()
      .isLength({ min: 5, max: 200 })
      .withMessage('Address must be between 5 and 200 characters');
  }

  static validateLocation(field) {
    return body(field)
      .optional()
      .trim()
      .isLength({ min: 2, max: 50 })
      .withMessage(`${field} must be between 2 and 50 characters`)
      .matches(/^[a-zA-Z\s]+$/)
      .withMessage(`${field} can only contain letters and spaces`);
  }

  static validateImageUrl(field = 'image') {
    return body(field)
      .optional()
      .isURL({ protocols: ['http', 'https'], require_protocol: true })
      .withMessage('Image must be a valid URL');
  }

  static validateEnum(field, values) {
    return body(field)
      .optional()
      .isIn(values)
      .withMessage(`${field} must be one of: ${values.join(', ')}`);
  }

  static validatePrice(field = 'price') {
    return body(field)
      .isNumeric({ no_symbols: false })
      .withMessage('Price must be a valid number')
      .custom((value) => {
        if (parseFloat(value) < 0) {
          throw new Error('Price cannot be negative');
        }
        if (!validator.isDecimal(value.toString(), { decimal_digits: '0,2' })) {
          throw new Error('Price must have at most 2 decimal places');
        }
        return true;
      });
  }

  static validateQuantity(field = 'quantity') {
    return body(field)
      .isInt({ min: 0 })
      .withMessage('Quantity must be a positive integer');
  }

  static validateMongoId(field = 'id') {
    return param(field).isMongoId().withMessage('Invalid ID format');
  }

  static validateDate(field, future = false) {
    return body(field)
      .optional()
      .isISO8601()
      .withMessage('Invalid date format')
      .custom((value) => {
        const date = new Date(value);
        const now = new Date();
        if (future && date <= now) {
          throw new Error('Date must be in the future');
        }
        if (!future && date > now) {
          throw new Error('Date cannot be in the future');
        }
        return true;
      });
  }
  static validateDescription(field = 'description') {
    return body(field)
      .notEmpty()
      .withMessage('Description is required')
      .isLength({ min: 10, max: 100 })
      .withMessage('Description must be between 10 and 100 characters')
      .trim();
  }
  static validateDiscount(field = 'discount') {
    return body(field)
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Discount must be a positive number');
  }
  static validateRating(field = 'rating') {
    return body(field)
      .optional({ nullable: true })
      .isInt({ min: 0, max: 5 })
      .withMessage('Rating must be an integer between 0 and 5.')
      .toInt();
  }

  static validateComment(field = 'comment') {
    return body(field)
      .optional({ nullable: true })
      .isString()
      .withMessage('Comment must be text.')
      .bail()
      .isLength({ min: 0, max: 500 })
      .withMessage(`Comment must be 500 characters or fewer.`)
      .trim()
      .customSanitizer((value) => sanitizeComment(value));
  }

  static validateMetadata(field = 'metadata') {
    return body(field)
      .optional({ nullable: true })
      .custom((value) => metadataShapeValidator(value));
  }

  // Model-specific validation chains
  static validateAdmin() {
    return [
      // this.validateName("name"),
      this.validateImageUrl('image'),
      this.validateAddress('address'),
      this.validateLocation('country'),
      this.validateLocation('city'),
      this.validateEmail('email'),
      this.validateEnum('status', ['Active', 'Inactive']),
      this.validatePhone('phone', false),
      // this.validatePassword("password", false),
      this.validateEnum('role', ['Admin', 'Super Admin', 'Manager', 'CEO']),
      this.handleValidationErrors,
    ];
  }

  static validateFeedback() {
    return [
      this.validateRating(),
      this.validateComment(),
      this.validateEmail(),
      this.validateMetadata(),
      this.handleValidationErrors,
    ];
  }

  static validateUser() {
    return [
      // this.validateName("name"),
      // body("firstName")
      //   .optional()
      //   .trim()
      //   .isLength({ min: 2, max: 30 })
      //   .withMessage("First name must be between 2 and 30 characters"),
      this.validateEmail('email'),
      this.validatePhone('phone', false),
      this.validatePassword('password', true),
      this.validateAddress('address'),
      this.validateImageUrl('profilePicture'),
      body('dateOfBirth')
        .optional()
        .isISO8601()
        .withMessage('Invalid date of birth'),
      this.validateEnum('gender', ['Male', 'Female', 'Other']),
      this.validateEnum('status', ['Active', 'Inactive', 'Suspended']),
      this.handleValidationErrors,
    ];
  }
  // Model-specific validation chains
  static validateTemplate() {
    return [
      // this.validateMongoId('templateCategoryId'),
      this.validateName('name'),
      // body('templateJson', 'Template JSON is required').notEmpty(),
      // this.validatePrice('template_price'),
      // this.validateImageUrl('templateThumbnail'),
      // body('templateTags', 'Template tags must be an array').isArray(),
      // this.validateMongoId('userId'),
      this.handleValidationErrors,
    ];
  }
  static validateTemplateCatagory() {
    return [
      this.validateName('name'),
      //  this.validateDescription("description")
    ];
  }
  static validateFont() {
    return [
      body('font_name')
        .notEmpty()
        .withMessage('Font name is required')
        .isString()
        .withMessage('Font name must be a string')
        .trim(),
      body('font_file')
        .notEmpty()
        .withMessage('Font file is required')
        .matches(/\.ttf$/i)
        .withMessage('Only .ttf font files are allowed'),
    ];
  }
  static validateImage() {
    return [
      body('image_name')
        .notEmpty()
        .withMessage('Image name is required')
        .isString()
        .withMessage('Image name must be a string')
        .trim(),
      this.validateImageUrl('image'),
    ];
  }
  static validateElement() {
    return [
      body('element_name')
        .notEmpty()
        .withMessage('Element name is required')
        .isString()
        .withMessage('Element name must be a string')
        .trim(),
    ];
  }
  static validateElementCatagory() {
    return [
      this.validateName('name'),
      //  this.validateDescription("description")
    ];
  }
  static validateProduct() {
    return [
      body('title').trim().notEmpty().withMessage('Title is required'),

      // body('sku').trim().notEmpty().withMessage('SKU is required'),

      // body("image")
      //   .trim()
      //   .notEmpty()
      //   .withMessage("Image is required")
      //   .isURL()
      //   .withMessage("Image must be a valid URL"),

      body('originalPrice')
        .notEmpty()
        .withMessage('Original price is required')
        .isFloat({ min: 0 })
        .withMessage('Original price must be a positive number'),

      body('price')
        .notEmpty()
        .withMessage('Price is required')
        .isFloat({ min: 0 })
        .withMessage('Price must be a positive number'),
      this.validateDiscount('discount'),
      // this.validateDescription("description"),
      body('category')
        .notEmpty()
        .withMessage('Category is required')
        .custom((value) => {
          try {
            const category = JSON.parse(value);
            if (!category || typeof category !== 'object') {
              throw new Error('Category must be a valid JSON object');
            }
            if (
              !category.name ||
              typeof category.name !== 'string' ||
              category.name.trim() === ''
            ) {
              throw new Error(
                'Category name is required and must be a non-empty string'
              );
            }
            if (
              !category.id ||
              typeof category.id !== 'string' ||
              category.id.trim() === ''
            ) {
              throw new Error(
                'Category ID is required and must be a non-empty string'
              );
            }
            if (!validator.isMongoId(category.id)) {
              throw new Error('Category ID must be a valid Mongo ID');
            }
            return true;
          } catch (error) {
            throw new Error(`Invalid category format: ${error.message}`);
          }
        }),

      // body('stock')
      //   .notEmpty()
      //   .withMessage('Stock is required')
      //   .isInt({ min: 0 })
      //   .withMessage('Stock must be a non-negative integer'),

      body('sizes').optional().isArray().withMessage('Sizes must be an array'),

      body('sizes.*.name')
        .optional()
        .notEmpty()
        .withMessage('Each size must have a name'),

      body('sizes.*.productWidth')
        .optional()
        .notEmpty()
        .withMessage('Each size must have a product width'),

      body('sizes.*.productHeight')
        .optional()
        .notEmpty()
        .withMessage('Each size must have a product height'),

      body('sizes.*.price')
        .optional()
        .isFloat({ min: 0 })
        .withMessage('Each size price must be a positive number'),

      body('status')
        .optional()
        .isIn(['active', 'inActive'])
        .withMessage("Status must be either 'active' or 'inActive'"),

      this.handleValidationErrors,
    ];
  }
  static validateOrderStatus() {
    return [
      body('status')
        .optional()
        .isIn(['pending', 'processing', 'delivered', 'cancel'])
        .withMessage('Invalid order status'),
      this.handleValidationErrors,
    ];
  }
  static validateOrder() {
    return [
      this.validateMongoId('userId'),
      this.validateName('name'),
      this.validateAddress('address'),
      this.validateEmail('email'),
      this.validatePhone('phone', false),
      this.validateLocation('city'),
      this.validateLocation('country'),
      this.validatePrice('shippingCost'),
      this.validateDiscount('discount'),
      body('zipCode').trim().notEmpty().withMessage('Zip Code is required'),
      body('subTotal')
        .notEmpty()
        .withMessage('Subtotal is required')
        .isNumeric()
        .withMessage('Subtotal must be a number'),
      body('totalAmount')
        .notEmpty()
        .withMessage('Total amount is required')
        .isNumeric()
        .withMessage('Total amount must be a number'),
      body('shippingOption')
        .optional()
        .isString()
        .withMessage('Shipping option must be a string'),
      body('cardInfo')
        .optional()
        .isObject()
        .withMessage('Card info must be an object'),
      body('paymentIntent')
        .optional()
        .isObject()
        .withMessage('Payment intent must be an object'),
      body('paymentMethod')
        .trim()
        .notEmpty()
        .withMessage('Payment method is required'),
      body('paymentStatus')
        .optional()
        .isIn(['pending', 'success', 'failed'])
        .withMessage('Invalid payment status'),
      body('status')
        .optional()
        .isIn(['pending', 'processing', 'delivered', 'cancel'])
        .withMessage('Invalid order status'),
      body('image')
        .optional()
        .custom((value) => {
          if (!value.url || !value.public_id) {
            throw new Error('Both url and public_id are required in image');
          }
          return true;
        }),

      this.handleValidationErrors,
    ];
  }
  static validateCoupon() {
    return [
      body('title').trim().notEmpty().withMessage('Title is required'),
      body('logo').trim().isURL().withMessage('Logo must be a valid URL'),
      body('couponCode')
        .trim()
        .notEmpty()
        .withMessage('Coupon code is required'),
      body('endTime')
        .notEmpty()
        .withMessage('End time is required')
        .isISO8601()
        .toDate()
        .withMessage('End time must be a valid date'),
      body('discountPercentage')
        .isNumeric()
        .withMessage('Discount must be a number'),
      body('minimumAmount')
        .isNumeric()
        .withMessage('Minimum amount must be a number'),
      body('productType')
        .trim()
        .notEmpty()
        .withMessage('Product type is required'),
      this.handleValidationErrors,
    ];
  }
  static validateCategory() {
    return [
      body('name').trim().notEmpty().withMessage(' Category Name is required'),

      // body("img").optional().isURL().withMessage("Image must be a valid URL"),

      // body("children")
      //   .optional()
      //   .isArray()
      //   .withMessage("Children must be an array of strings"),

      // body("children.*")
      //   .optional()
      //   .isString()
      //   .withMessage("Each child must be a string"),
      // this.validateDescription("description"),
      // body("status")
      //   .optional()
      //   .isIn(["Show", "Hide"])
      //   .withMessage("Status must be 'Show' or 'Hide'"),

      // body("products")
      //   .optional()
      //   .isArray()
      //   .withMessage("Products must be an array"),

      // body("products.*")
      //   .optional()
      //   .isMongoId()
      //   .withMessage("Each product ID must be a valid Mongo ID"),

      this.handleValidationErrors,
    ];
  }
  static validateBrand() {
    return [
      body('logo')
        .optional()
        .isURL()
        .withMessage('Please provide a valid URL for logo'),

      body('name')
        .notEmpty()
        .withMessage('Brand name is required')
        .isLength({ max: 100 })
        .withMessage('Brand name must not exceed 100 characters'),

      body('email')
        .optional()
        .isEmail()
        .withMessage('Please provide a valid email'),

      body('website')
        .optional()
        .isURL()
        .withMessage('Please provide a valid URL for website'),

      this.validateDescription('description'),

      body('location')
        .optional()
        .isString()
        .withMessage('Location must be a string'),

      body('status')
        .optional()
        .isIn(['active', 'inactive'])
        .withMessage("Status must be either 'active' or 'inactive'"),

      body('products')
        .optional()
        .isArray()
        .withMessage('Products must be an array'),

      body('products.*')
        .optional()
        .isMongoId()
        .withMessage('Each product ID must be a valid Mongo ID'),

      this.handleValidationErrors,
    ];
  }
}

module.exports = { validationResult, MiddlewareValidator };
