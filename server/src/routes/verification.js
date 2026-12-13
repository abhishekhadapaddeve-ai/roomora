import express from 'express';
import {
  User,
  VerificationRequest,
} from '../models/index.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { uploadVerificationDoc, handleUploadError } from '../middleware/upload.js';
import { cleanString, cleanMultiline } from '../utils/sanitize.js';

const router = express.Router();

router.get('/my-status', authenticate, requireRole('owner'), async (req, res) => {
  try {
    const latest = await VerificationRequest.findOne({ ownerId: req.user._id })
      .sort({ createdAt: -1 })
      .lean();

    const user = await User.findById(req.user._id).select('ownerVerified').lean();

    res.json({
      ownerVerified: Boolean(user?.ownerVerified),
      latestRequest: latest
        ? {
            id: latest._id.toString(),
            document_type: latest.documentType,
            notes: latest.notes,
            status: latest.status,
            review_note: latest.reviewNote,
            created_at: latest.createdAt,
          }
        : null,
    });
  } catch (err) {
    console.error('Verification status error:', err);
    res.status(500).json({ error: 'Unable to load verification status.' });
  }
});

router.post(
  '/request',
  authenticate,
  requireRole('owner'),
  uploadVerificationDoc.single('document'),
  handleUploadError,
  async (req, res) => {
    const documentType = cleanString(req.body.documentType, 80);
    const notes = cleanMultiline(req.body.notes, 500);

    if (!documentType) {
      return res.status(400).json({ error: 'Please select the verification document type.' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Please upload a valid JPG, PNG, WebP, or PDF document.' });
    }

    const pending = await VerificationRequest.findOne({
      ownerId: req.user._id,
      status: 'pending',
    });
    if (pending) {
      return res.status(409).json({ error: 'You already have a pending verification request under review.' });
    }

    const fileName = req.file.filename || req.file.originalname;
    const created = await VerificationRequest.create({
      ownerId: req.user._id,
      documentType,
      documentFilePath: fileName,
      notes,
      status: 'pending',
    });

    res.status(201).json({
      id: created._id.toString(),
      status: 'pending',
      message: 'Verification request submitted securely. Only authorized administrators can inspect your document.',
    });
  }
);

export default router;