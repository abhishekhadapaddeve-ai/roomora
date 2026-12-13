import express from 'express';
import {
  Conversation,
  Message,
  Listing,
  User,
} from '../models/index.js';
import { authenticate } from '../middleware/auth.js';
import { messageLimiter } from '../middleware/rateLimiters.js';
import { cleanMultiline } from '../utils/sanitize.js';

const router = express.Router();

router.get('/conversations', authenticate, async (req, res) => {
  try {
    const conversations = await Conversation.find({
      $or: [{ seekerId: req.user._id }, { ownerId: req.user._id }],
    })
      .populate('listingId', 'title city locality rentMonthly availabilityStatus')
      .populate('seekerId', 'name seekerType institutionOrWorkplace')
      .populate('ownerId', 'name ownerVerified')
      .sort({ lastMessageAt: -1 })
      .lean();

    const enriched = await Promise.all(conversations.map(async (c) => {
      const lastMessage = await Message.findOne({ conversationId: c._id })
        .sort({ createdAt: -1 })
        .select('body createdAt senderId')
        .lean();
      const unreadCount = await Message.countDocuments({
        conversationId: c._id,
        senderId: { $ne: req.user._id },
        isRead: false,
      });

      return {
        id: c._id,
        listingId: c.listingId._id,
        listingTitle: c.listingId.title,
        listingLocation: `${c.listingId.locality}, ${c.listingId.city}`,
        listingRent: c.listingId.rentMonthly,
        listingAvailability: c.listingId.availabilityStatus,
        seekerId: c.seekerId._id,
        seekerName: c.seekerId.name,
        seekerType: c.seekerId.seekerType,
        seekerOrg: c.seekerId.institutionOrWorkplace,
        ownerId: c.ownerId._id,
        ownerName: c.ownerId.name,
        ownerVerified: Boolean(c.ownerId.ownerVerified),
        isBlockedByOwner: Boolean(c.isBlockedByOwner),
        isBlockedBySeeker: Boolean(c.isBlockedBySeeker),
        lastMessage: lastMessage?.body || '',
        lastMessageAt: c.lastMessageAt,
        unreadCount,
      };
    }));

    res.json({ conversations: enriched });
  } catch (err) {
    console.error('Conversations error:', err);
    res.status(500).json({ error: 'Unable to load inbox.' });
  }
});

router.get('/conversations/:id', authenticate, async (req, res) => {
  try {
    const convo = await Conversation.findById(req.params.id)
      .populate('listingId', 'title city locality rentMonthly showContactDetails contactNote')
      .populate('seekerId', 'name seekerType institutionOrWorkplace')
      .populate('ownerId', 'name ownerVerified phone email allowDirectContact')
      .lean();

    if (!convo) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }
    if (convo.seekerId._id.toString() !== req.user._id.toString() && convo.ownerId._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'You do not have access to this conversation.' });
    }

    await Message.updateMany(
      { conversationId: convo._id, senderId: { $ne: req.user._id }, isRead: false },
      { isRead: true }
    );

    const messages = await Message.find({ conversationId: convo._id })
      .populate('senderId', 'name role')
      .sort({ createdAt: 1 })
      .lean();

    const showContact = Boolean(convo.listingId.showContactDetails && convo.ownerId.allowDirectContact);

    res.json({
      conversation: {
        id: convo._id,
        listingId: convo.listingId._id,
        listingTitle: convo.listingId.title,
        listingLocation: `${convo.listingId.locality}, ${convo.listingId.city}`,
        listingRent: convo.listingId.rentMonthly,
        seekerId: convo.seekerId._id,
        seekerName: convo.seekerId.name,
        seekerType: convo.seekerId.seekerType,
        seekerOrg: convo.seekerId.institutionOrWorkplace,
        ownerId: convo.ownerId._id,
        ownerName: convo.ownerId.name,
        ownerVerified: Boolean(convo.ownerId.ownerVerified),
        ownerDirectContact: showContact
          ? { phone: convo.ownerId.phone, email: convo.ownerId.email, note: convo.listingId.contactNote }
          : null,
        isBlockedByOwner: Boolean(convo.isBlockedByOwner),
        isBlockedBySeeker: Boolean(convo.isBlockedBySeeker),
        lastMessageAt: convo.lastMessageAt,
      },
      messages: messages.map((m) => ({
        id: m._id.toString(),
        conversation_id: m.conversationId.toString(),
        sender_id: m.senderId._id.toString(),
        sender_name: m.senderId.name,
        sender_role: m.senderId.role,
        body: m.body,
        is_read: m.isRead,
        created_at: m.createdAt,
      })),
    });
  } catch (err) {
    console.error('Conversation detail error:', err);
    res.status(500).json({ error: 'Unable to load conversation.' });
  }
});

router.post('/conversations', authenticate, messageLimiter, async (req, res) => {
  const { listingId, message } = req.body;
  const body = cleanMultiline(message, 1500);

  if (!listingId) {
    return res.status(400).json({ error: 'Listing ID is required.' });
  }
  if (body.length < 5) {
    return res.status(400).json({ error: 'Please write an enquiry message of at least 5 characters.' });
  }

  const listing = await Listing.findById(listingId);
  if (!listing || listing.moderationStatus !== 'approved') {
    return res.status(404).json({ error: 'This listing is not available for enquiries.' });
  }
  if (listing.ownerId.toString() === req.user._id.toString()) {
    return res.status(400).json({ error: 'You cannot send an enquiry to your own listing.' });
  }

  let convo = await Conversation.findOne({ listingId, seekerId: req.user._id });

  const now = new Date();
  if (!convo) {
    convo = await Conversation.create({
      listingId,
      seekerId: req.user._id,
      ownerId: listing.ownerId,
      lastMessageAt: now,
      createdAt: now,
    });
  } else if (convo.isBlockedByOwner || convo.isBlockedBySeeker) {
    return res.status(403).json({ error: 'Messaging is currently blocked in this conversation.' });
  }

  const msg = await Message.create({
    conversationId: convo._id,
    senderId: req.user._id,
    body,
    isRead: false,
    createdAt: now,
  });

  await Conversation.findByIdAndUpdate(convo._id, { lastMessageAt: now });

  res.status(201).json({
    conversationId: convo._id,
    message: {
      id: msg._id,
      conversation_id: convo._id,
      sender_id: req.user._id,
      body,
      created_at: now,
    },
    channelNotice: 'Delivered via Roomora In-App Inbox (external SMS/email alerts are not enabled on this server; configure an email/SMS provider to enable them).',
  });
});

router.post('/conversations/:id/messages', authenticate, messageLimiter, async (req, res) => {
  const convo = await Conversation.findById(req.params.id);
  if (!convo) return res.status(404).json({ error: 'Conversation not found.' });
  if (convo.seekerId.toString() !== req.user._id.toString() && convo.ownerId.toString() !== req.user._id.toString()) {
    return res.status(403).json({ error: 'You do not have access to this conversation.' });
  }
  if (convo.isBlockedByOwner || convo.isBlockedBySeeker) {
    return res.status(403).json({ error: 'This conversation has been blocked and cannot receive new messages.' });
  }

  const body = cleanMultiline(req.body.body, 1500);
  if (!body) {
    return res.status(400).json({ error: 'Message cannot be empty.' });
  }

  const now = new Date();
  const msg = await Message.create({
    conversationId: convo._id,
    senderId: req.user._id,
    body,
    isRead: false,
    createdAt: now,
  });

  await Conversation.findByIdAndUpdate(convo._id, { lastMessageAt: now });

  const sender = await User.findById(req.user._id).select('name role');

  res.status(201).json({
    message: {
      id: msg._id,
      conversation_id: convo._id,
      sender_id: req.user._id,
      sender_name: sender.name,
      sender_role: sender.role,
      body,
      is_read: false,
      created_at: now,
    },
  });
});

router.patch('/conversations/:id/block', authenticate, async (req, res) => {
  const convo = await Conversation.findById(req.params.id);
  if (!convo) return res.status(404).json({ error: 'Conversation not found.' });
  if (convo.seekerId.toString() !== req.user._id.toString() && convo.ownerId.toString() !== req.user._id.toString()) {
    return res.status(403).json({ error: 'You do not have access to this conversation.' });
  }

  const blocked = req.body.blocked === true;
  if (req.user._id.toString() === convo.ownerId.toString()) {
    convo.isBlockedByOwner = blocked;
  } else {
    convo.isBlockedBySeeker = blocked;
  }
  await convo.save();

  res.json({ blocked });
});

export default router;