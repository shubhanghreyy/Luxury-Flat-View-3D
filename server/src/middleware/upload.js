const multer = require('multer');
const path = require('path');
const AppError = require('../utils/AppError');

const memory = multer.memoryStorage();

const svgUpload = multer({
  storage: memory,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext !== '.svg' || file.mimetype !== 'image/svg+xml') {
      return cb(
        new AppError(
          400,
          'INVALID_FILE',
          'Non-SVG uploads rejected: file must be .svg with type image/svg+xml'
        )
      );
    }
    cb(null, true);
  },
}).single('file');

const IMAGE_TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};
const imageUpload = multer({
  storage: multer.diskStorage({
    destination: path.join(__dirname, '../../uploads/images'),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!IMAGE_TYPES[ext] || IMAGE_TYPES[ext] !== file.mimetype) {
      return cb(new AppError(400, 'INVALID_FILE', 'Only jpg, png or webp images are allowed'));
    }
    cb(null, true);
  },
}).single('file');

module.exports = { svgUpload, imageUpload };
