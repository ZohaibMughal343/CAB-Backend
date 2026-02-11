const multer = require('multer');
const path = require('path');
const fs = require('fs');

// File filter function to validate file types
const fileFilter = (req, file, cb) => {
  // Accept only specific file types
  const allowedTypes = ['.json', '.jpg', '.jpeg', '.png'];
  const ext = path.extname(file.originalname).toLowerCase();
  
  if (allowedTypes.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only JSON, JPG, JPEG and PNG files are allowed.'), false);
  }
};

// Create storage engine
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    try {
      // Create absolute path for uploads
      const uploadPath = path.join(process.cwd(), 'tmp', 'files');
      
      // Create directory if it doesn't exist
      fs.mkdirSync(uploadPath, { recursive: true });
      cb(null, uploadPath);
    } catch (error) {
      cb(new Error('Failed to create upload directory: ' + error.message));
    }
  },
  filename: function (req, file, cb) {
    try {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      cb(null, `${file.fieldname}-${uniqueSuffix}${path.extname(file.originalname)}`);
    } catch (error) {
      cb(new Error('Failed to generate filename: ' + error.message));
    }
  },
});

// Multer upload instance with error handling
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB file size limit
  },
  onError: function(err, next) {
    console.error('Error in file upload:', err);
    next(err);
  }
});

module.exports = upload;