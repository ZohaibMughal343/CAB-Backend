const validator = require("validator");

// Common validation rules that can be reused across models
const validationRules = {
  // Name validations
  // name: {
  //   required: [true, "Name is required"],
  //   trim: true,
  //   minlength: [2, "Name must be at least 2 characters long"],
  //   maxlength: [50, "Name cannot exceed 50 characters"],
  //   validate: {
  //     validator: function (v) {
  //       return validator.isAlpha(v.replace(/\s/g, ""), "en-US");
  //     },
  //     message: "Name can only contain letters and spaces",
  //   },
  // },

  // Email validations
  email: {
    required: [true, "Email is required"],
    unique: true,
    lowercase: true,
    trim: true,
    validate: {
      validator: validator.isEmail,
      message: "Please enter a valid email address",
    },
  },

  // Phone validations
  phone: {
    required: false,
    trim: true,
    validate: {
      validator: function (v) {
        if (!v) return true;
        return validator.isMobilePhone(v, "any", { strictMode: false });
      },
      message: "Please enter a valid phone number",
    },
  },

  // Password validations
  password: {
    required: [true, "Password is required"],
    minlength: [8, "Password must be at least 8 characters long"],
    validate: {
      validator: function (v) {
        if (!v) return false;
        if (v.startsWith("$2")) return true; // Already hashed
        return validator.isStrongPassword(v, {
          minLength: 8,
          minLowercase: 1,
          minUppercase: 1,
          minNumbers: 1,
          minSymbols: 1,
        });
      },
      message:
        "Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character",
    },
  },

  // Optional password (for updates)
  optionalPassword: {
    required: false,
    minlength: [8, "Password must be at least 8 characters long"],
    validate: {
      validator: function (v) {
        if (!v) return true;
        if (v.startsWith("$2")) return true; // Already hashed
        return validator.isStrongPassword(v, {
          minLength: 8,
          minLowercase: 1,
          minUppercase: 1,
          minNumbers: 1,
          minSymbols: 1,
        });
      },
      message:
        "Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character",
    },
  },

  // Address validations
  address: {
    required: false,
    trim: true,
    maxlength: [200, "Address cannot exceed 200 characters"],
    validate: {
      validator: function (v) {
        if (!v) return true;
        return validator.isLength(v, { min: 5 });
      },
      message: "Address must be at least 5 characters long",
    },
  },

  // City/Country validations
  location: {
    required: false,
    trim: true,
    minlength: [2, "Location must be at least 2 characters long"],
    maxlength: [50, "Location cannot exceed 50 characters"],
    validate: {
      validator: function (v) {
        if (!v) return true;
        return validator.isAlpha(v.replace(/\s/g, ""), "en-US");
      },
      message: "Location can only contain letters and spaces",
    },
  },

  // URL validations
  imageUrl: {
    required: false,
    validate: {
      validator: function (v) {
        if (!v) return true;
        return validator.isURL(v, {
          protocols: ["http", "https"],
          require_protocol: true,
        });
      },
      message: "Image must be a valid URL",
    },
  },

  // Status validations
  status: (values = ["Active", "Inactive"]) => ({
    required: false,
    default: values[0],
    enum: {
      values: values,
      message: `Status must be one of: ${values.join(", ")}`,
    },
  }),

  // Role validations
  role: (values, defaultRole = values[0]) => ({
    required: [true, "Role is required"],
    default: defaultRole,
    enum: {
      values: values,
      message: `Role must be one of: ${values.join(", ")}`,
    },
  }),

  // Date validations
  futureDate: {
    type: Date,
    validate: {
      validator: function (v) {
        if (!v) return true;
        return validator.isDate(v.toISOString()) && v > new Date();
      },
      message: "Date must be in the future",
    },
  },

  pastDate: {
    type: Date,
    default: Date.now,
    validate: {
      validator: function (v) {
        return validator.isDate(v.toISOString()) && v <= new Date();
      },
      message: "Date cannot be in the future",
    },
  },

  // Numeric validations
  price: {
    type: Number,
    required: [true, "Price is required"],
    min: [0, "Price cannot be negative"],
    validate: {
      validator: function (v) {
        return validator.isDecimal(v.toString(), { decimal_digits: "0,2" });
      },
      message: "Price must be a valid decimal with up to 2 decimal places",
    },
  },

  quantity: {
    type: Number,
    required: [true, "Quantity is required"],
    min: [0, "Quantity cannot be negative"],
    validate: {
      validator: function (v) {
        return validator.isInt(v.toString(), { min: 0 });
      },
      message: "Quantity must be a positive integer",
    },
  },

  // MongoDB ObjectId validation
  objectId: {
    type: String,
    validate: {
      validator: function (v) {
        if (!v) return true;
        return validator.isMongoId(v);
      },
      message: "Invalid ID format",
    },
  },
};

module.exports = validationRules;
