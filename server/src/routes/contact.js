import express from 'express';
import { ContactSubmission } from '../models/index.js';
import { cleanString, cleanMultiline, isValidEmail } from '../utils/sanitize.js';

const router = express.Router();

router.post('/', async (req, res) => {
  const name = cleanString(req.body.name, 80);
  const email = cleanString(req.body.email, 120);
  const subject = cleanString(req.body.subject, 140);
  const message = cleanMultiline(req.body.message, 2000);

  if (name.length < 2) return res.status(400).json({ error: 'Please enter your name.' });
  if (!isValidEmail(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
  if (subject.length < 3) return res.status(400).json({ error: 'Please enter a subject.' });
  if (message.length < 10) return res.status(400).json({ error: 'Message must be at least 10 characters.' });

  const created = await ContactSubmission.create({
    name,
    email,
    subject,
    message,
  });

  res.status(201).json({
    id: created._id.toString(),
    message: 'Your message has been saved. Our academic project support inbox has recorded your enquiry.',
  });
});

export default router;
