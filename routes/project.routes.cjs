const express = require('express');
const multer = require('multer');
const router = express.Router();

const upload = multer();
const {
  createProject,
  updateProject,
} = require('../controller/project.controller.cjs');
const verifyToken = require('../middleware/verifyToken.cjs');
const { asyncHandler } = require('../errors/ApiError.cjs');

const {
  MiddlewareValidator,
} = require('../middleware/validators/middlewareValidator.cjs');
const { strictLimiter } = require('../middleware/expresslimit.cjs');

//register a staff
router.post('/', strictLimiter, verifyToken, asyncHandler(createProject));

//register a staff
router.patch('/:id', verifyToken, asyncHandler(updateProject));

module.exports = router;
