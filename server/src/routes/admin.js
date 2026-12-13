import express from 'express';
import path from 'path';
import fs from 'fs';
import {
  User,
  Listing,
  Report,
  VerificationRequest,
  AuditLog,
  Conversation,
} from '../models/index.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { cleanString, cleanMultiline } from '../utils/sanitize.js';
import { recordAudit } from '../utils/audit.js';
import { config } from '../config/env.js';

const router = express.Router();

router.use(authenticate, requireRole('admin'));

router.get('/stats', async (_req, res) => {
  try {
    const usersByRole = await User.aggregate([
      { $group: { _id: '$role', count: { $sum: 1 } } },
    ]);

    const listingsByModeration = await Listing.aggregate([
      { $group: { _id: '$moderationStatus', count: { $sum: 1 } } },
    ]);

    const openReports = await Report.countDocuments({
      status: { $in: ['open', 'in_review'] },
    });

    const pendingVerifications = await VerificationRequest.countDocuments({
      status: 'pending',
    });

    const deletionRequests = await User.countDocuments({
      deletionRequested: true,
      isActive: true,
    });

    const totalConversations = await Conversation.countDocuments();

    res.json({
      usersByRole,
      listingsByModeration,
      openReports,
      pendingVerifications,
      deletionRequests,
      totalConversations,
    });
  } catch (err) {
    console.error('Admin stats error:', err);
    res.status(500).json({ error: 'Unable to load admin statistics.' });
  }
});

router.get('/listings', async (_req, res) => {
  try {
    const listings = await Listing.find()
      .populate('ownerId', 'name email ownerVerified')
      .sort({ createdAt: -1 })
      .lean();

    const enriched = await Promise.all(listings.map(async (l) => {
      const openReportsCount = await Report.countDocuments({
        targetType: 'listing',
        targetId: l._id,
        status: { $in: ['open', 'in_review'] },
      });
      return {
        id: l._id.toString(),
        title: l.title,
        locality: l.locality,
        city: l.city,
        rent_monthly: l.rentMonthly,
        open_reports: openReportsCount,
        owner_name: l.ownerId?.name || 'Roomora Host',
        owner_email: l.ownerId?.email || '',
        moderation_status: l.moderationStatus,
        moderation_reason: l.moderationReason,
      };
    }));

    res.json({ listings: enriched });
  } catch (err) {
    console.error('Admin listings error:', err);
    res.status(500).json({ error: 'Unable to load listings for review.' });
  }
});

router.patch('/listings/:id/moderate', async (req, res) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing) return res.status(404).json({ error: 'Listing not found.' });

    const status = req.body.status;
    const reason = cleanString(req.body.reason, 300);

    if (!['approved', 'rejected', 'hidden', 'pending'].includes(status)) {
      return res.status(400).json({ error: 'Invalid moderation status.' });
    }
    if ((status === 'rejected' || status === 'hidden') && reason.length < 4) {
      return res.status(400).json({ error: 'Please provide a clear moderation reason (at least 4 characters).' });
    }

    listing.moderationStatus = status;
    listing.moderationReason = reason;
    await listing.save();

    await recordAudit({
      actorId: req.user._id,
      action: `listing_${status}`,
      targetType: 'listing',
      targetId: listing._id,
      reason: reason || `Status changed to ${status}`,
    });

    res.json({
      id: listing._id,
      moderationStatus: status,
      moderationReason: reason,
    });
  } catch (err) {
    console.error('Admin moderate error:', err);
    res.status(500).json({ error: 'Unable to moderate listing.' });
  }
});

router.get('/reports', async (_req, res) => {
  try {
    const reports = await Report.find()
      .populate('reporterId', 'name email')
      .populate('reviewedBy', 'name')
      .sort({ status: 1, createdAt: -1 })
      .lean();

    const enriched = await Promise.all(reports.map(async (r) => {
      let targetSummary = String(r.targetId);
      if (r.targetType === 'listing') {
        const l = await Listing.findById(r.targetId).select('title city locality moderationStatus').lean();
        targetSummary = l ? `${l.title} (${l.locality}, ${l.city}) [${l.moderationStatus}]` : 'Deleted listing';
      } else {
        const u = await User.findById(r.targetId).select('name role isActive').lean();
        targetSummary = u ? `${u.name} (${u.role}) [${u.isActive ? 'active' : 'suspended'}]` : 'Deleted user';
      }
      return {
        id: r._id.toString(),
        target_type: r.targetType,
        targetSummary,
        reason: r.reason,
        details: r.details,
        reporter_name: r.reporterId?.name || 'Unknown',
        created_at: r.createdAt,
        status: r.status,
        resolution_note: r.resolutionNote,
      };
    }));

    res.json({ reports: enriched });
  } catch (err) {
    console.error('Admin reports error:', err);
    res.status(500).json({ error: 'Unable to load reports.' });
  }
});

router.patch('/reports/:id', async (req, res) => {
  try {
    const report = await Report.findById(req.params.id);
    if (!report) return res.status(404).json({ error: 'Report not found.' });

    const status = req.body.status;
    const resolutionNote = cleanMultiline(req.body.resolutionNote, 400);
    if (!['open', 'in_review', 'resolved', 'dismissed'].includes(status)) {
      return res.status(400).json({ error: 'Invalid report status.' });
    }

    report.status = status;
    report.resolutionNote = resolutionNote;
    report.reviewedBy = req.user._id;
    await report.save();

    await recordAudit({
      actorId: req.user._id,
      action: `report_${status}`,
      targetType: 'report',
      targetId: report._id,
      reason: resolutionNote || `Report marked ${status}`,
    });

    res.json({ id: report._id, status, resolutionNote });
  } catch (err) {
    console.error('Admin report resolve error:', err);
    res.status(500).json({ error: 'Unable to resolve report.' });
  }
});

router.get('/users', async (_req, res) => {
  try {
    const users = await User.find()
      .select('name email role seekerType city isActive deletionRequested deletionRequestedAt ownerVerified createdAt')
      .sort({ deletionRequested: -1, createdAt: -1 })
      .lean();

    const usersWithListingCount = await Promise.all(users.map(async (u) => {
      const listingCount = await Listing.countDocuments({ ownerId: u._id });
      return {
        id: u._id.toString(),
        name: u.name,
        email: u.email,
        city: u.city,
        role: u.role,
        listing_count: listingCount,
        is_active: Boolean(u.isActive),
        deletion_requested: Boolean(u.deletionRequested),
      };
    }));

    res.json({ users: usersWithListingCount });
  } catch (err) {
    console.error('Admin users error:', err);
    res.status(500).json({ error: 'Unable to load users.' });
  }
});

router.patch('/users/:id', async (req, res) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ error: 'User not found.' });
    if (target._id.toString() === req.user._id.toString() && req.body.isActive === false) {
      return res.status(400).json({ error: 'Administrators cannot deactivate their own active session.' });
    }

    const isActive = req.body.isActive !== undefined ? req.body.isActive : target.isActive;
    const ownerVerified = req.body.ownerVerified !== undefined ? req.body.ownerVerified : target.ownerVerified;
    const reason = cleanString(req.body.reason || 'Admin account update', 250);

    target.isActive = isActive;
    target.ownerVerified = ownerVerified;
    await target.save();

    await recordAudit({
      actorId: req.user._id,
      action: isActive ? 'user_updated' : 'user_deactivated',
      targetType: 'user',
      targetId: target._id,
      reason,
    });

    res.json({
      id: target._id,
      isActive: Boolean(target.isActive),
      ownerVerified: Boolean(target.ownerVerified),
    });
  } catch (err) {
    console.error('Admin user update error:', err);
    res.status(500).json({ error: 'Unable to update user.' });
  }
});

router.get('/verifications', async (_req, res) => {
  try {
    const verifications = await VerificationRequest.find()
      .populate('ownerId', 'name email city')
      .sort({ status: 1, createdAt: -1 })
      .lean();

    const mapped = verifications.map((v) => ({
      id: v._id.toString(),
      owner_name: v.ownerId?.name || 'Roomora Host',
      owner_email: v.ownerId?.email || '',
      document_type: v.documentType,
      notes: v.notes,
      status: v.status,
      review_note: v.reviewNote,
    }));

    res.json({ verifications: mapped });
  } catch (err) {
    console.error('Admin verifications error:', err);
    res.status(500).json({ error: 'Unable to load verification requests.' });
  }
});

router.get('/verifications/:id/document', async (req, res) => {
  try {
    const v = await VerificationRequest.findById(req.params.id).select('documentFilePath').lean();
    if (!v) return res.status(404).json({ error: 'Verification request not found.' });

    const filePath = path.join(config.privateUploadsDir, 'verifications', path.basename(v.documentFilePath));
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Uploaded document file not found on disk.' });
    }
    res.sendFile(filePath);
  } catch (err) {
    console.error('Admin document download error:', err);
    res.status(500).json({ error: 'Unable to access document.' });
  }
});

router.patch('/verifications/:id', async (req, res) => {
  try {
    const v = await VerificationRequest.findById(req.params.id);
    if (!v) return res.status(404).json({ error: 'Verification request not found.' });

    const status = req.body.status;
    const reviewNote = cleanMultiline(req.body.reviewNote, 300);
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Status must be approved or rejected.' });
    }

    const now = new Date();
    v.status = status;
    v.reviewNote = reviewNote;
    v.reviewedBy = req.user._id;
    v.updatedAt = now;
    await v.save();

    const user = await User.findById(v.ownerId);
    if (user) {
      user.ownerVerified = status === 'approved';
      await user.save();
    }

    await recordAudit({
      actorId: req.user._id,
      action: `verification_${status}`,
      targetType: 'verification_request',
      targetId: v._id,
      reason: reviewNote || `Owner verification ${status}`,
    });

    res.json({ id: v._id, status, reviewNote });
  } catch (err) {
    console.error('Admin verification review error:', err);
    res.status(500).json({ error: 'Unable to review verification.' });
  }
});

router.get('/audit-logs', async (_req, res) => {
  try {
    const logs = await AuditLog.find()
      .populate('actorId', 'name role')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const mapped = logs.map((a) => ({
      id: a._id.toString(),
      created_at: a.createdAt,
      actor_name: a.actorId?.name || 'Unknown',
      actor_role: a.actorId?.role || '',
      action: a.action,
      target_type: a.targetType,
      target_id: a.targetId ? a.targetId.toString() : '',
      reason: a.reason,
    }));

    res.json({ logs: mapped });
  } catch (err) {
    console.error('Admin audit logs error:', err);
    res.status(500).json({ error: 'Unable to load audit logs.' });
  }
});

export default router;