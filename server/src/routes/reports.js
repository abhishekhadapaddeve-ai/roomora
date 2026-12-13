import express from 'express';
import {
  Report,
  Listing,
  User,
} from '../models/index.js';
import { authenticate } from '../middleware/auth.js';
import { reportLimiter } from '../middleware/rateLimiters.js';
import { cleanString, cleanMultiline } from '../utils/sanitize.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();

const ALLOWED_REASONS = [
  'Inaccurate details',
  'Duplicate content',
  'Suspicious payment request',
  'Harassment or inappropriate messages',
  'Unavailable room still listed',
  'Other concern',
];

router.post('/', authenticate, reportLimiter, async (req, res) => {
  const targetType = req.body.targetType === 'user' ? 'user' : 'listing';
  const targetId = cleanString(req.body.targetId, 80);
  const reason = cleanString(req.body.reason, 120);
  const details = cleanMultiline(req.body.details, 1000);

  if (!targetId) {
    return res.status(400).json({ error: 'Target ID is required.' });
  }
  if (!ALLOWED_REASONS.includes(reason) && reason.length < 3) {
    return res.status(400).json({ error: 'Please select a valid report reason.' });
  }

  if (targetType === 'listing') {
    const exists = await Listing.findById(targetId);
    if (!exists) return res.status(404).json({ error: 'Reported listing was not found.' });
  } else {
    const exists = await User.findById(targetId);
    if (!exists) return res.status(404).json({ error: 'Reported user was not found.' });
  }

  const report = await Report.create({
    reporterId: req.user._id,
    targetType,
    targetId,
    reason,
    details,
    status: 'open',
  });

  await recordAudit({
    actorId: req.user._id,
    action: 'report_created',
    targetType,
    targetId,
    reason: `Report: ${reason}`,
  });

  res.status(201).json({
    id: report._id.toString(),
    message: 'Thank you. Your report has been queued for administrator review.',
  });
});

export default router;