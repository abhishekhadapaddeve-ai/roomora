import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { randomUUID } from 'crypto';
import { config } from '../config/env.js';

const IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const VERIFICATION_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

let uploadListingPhotos;
let uploadVerificationDoc;

if (config.storageMode === 'cloudinary' && config.cloudinary.cloudName && config.cloudinary.apiKey && config.cloudinary.apiSecret) {
  import('multer-storage-cloudinary').then(({ CloudinaryStorage }) => {
    import('cloudinary').then(({ v2: cloudinary }) => {
      cloudinary.config({
        cloud_name: config.cloudinary.cloudName,
        api_key: config.cloudinary.apiKey,
        api_secret: config.cloudinary.apiSecret,
      });

      uploadListingPhotos = multer({
        storage: new CloudinaryStorage({
          cloudinary,
          params: {
            folder: 'roomora/listings',
            allowed_formats: ['jpg', 'png', 'webp'],
            transformation: [{ width: 1200, height: 900, crop: 'limit', quality: 'auto' }],
          },
        }),
        limits: { fileSize: config.maxUploadMb * 1024 * 1024, files: 6 },
        fileFilter: (_req, file, cb) => {
          if (!IMAGE_MIME_TYPES.has(file.mimetype)) {
            return cb(new Error('Only JPG, PNG, and WebP room images are allowed.'));
          }
          cb(null, true);
        },
      });

      uploadVerificationDoc = multer({
        storage: new CloudinaryStorage({
          cloudinary,
          params: {
            folder: 'roomora/verifications',
            allowed_formats: ['jpg', 'png', 'webp', 'pdf'],
            resource_type: 'raw',
          },
        }),
        limits: { fileSize: config.maxUploadMb * 1024 * 1024, files: 1 },
        fileFilter: (_req, file, cb) => {
          if (!VERIFICATION_MIME_TYPES.has(file.mimetype)) {
            return cb(new Error('Verification document must be a JPG, PNG, WebP, or PDF file.'));
          }
          cb(null, true);
        },
      });
    });
  }).catch((err) => {
    console.error('Cloudinary initialization failed:', err.message);
  });
}

if (!uploadListingPhotos) {
  const listingUploadsDir = path.join(config.uploadsDir, 'listings');
  const verificationUploadsDir = path.join(config.privateUploadsDir, 'verifications');

  fs.mkdirSync(listingUploadsDir, { recursive: true });
  fs.mkdirSync(verificationUploadsDir, { recursive: true });

  const listingStorage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, listingUploadsDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
      cb(null, `${randomUUID()}${ext}`);
    },
  });

  const verificationStorage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, verificationUploadsDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.pdf';
      cb(null, `${randomUUID()}${ext}`);
    },
  });

  uploadListingPhotos = multer({
    storage: listingStorage,
    limits: { fileSize: config.maxUploadMb * 1024 * 1024, files: 6 },
    fileFilter: (_req, file, cb) => {
      if (!IMAGE_MIME_TYPES.has(file.mimetype)) {
        return cb(new Error('Only JPG, PNG, and WebP room images are allowed.'));
      }
      cb(null, true);
    },
  });

  uploadVerificationDoc = multer({
    storage: verificationStorage,
    limits: { fileSize: config.maxUploadMb * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, cb) => {
      if (!VERIFICATION_MIME_TYPES.has(file.mimetype)) {
        return cb(new Error('Verification document must be a JPG, PNG, WebP, or PDF file.'));
      }
      cb(null, true);
    },
  });
}

export function handleUploadError(err, _req, res, next) {
  if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: `File is too large. Maximum size is ${config.maxUploadMb} MB per file.` });
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({ error: 'You can upload up to 6 photographs at once.' });
    }
    return res.status(400).json({ error: err.message });
  }
  if (err) {
    return res.status(400).json({ error: err.message });
  }
  next();
}

export { uploadListingPhotos, uploadVerificationDoc };
