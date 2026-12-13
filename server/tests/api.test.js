import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app.js';
import { config } from '../src/config/env.js';
import { User } from '../src/models/User.js';

let server;
let baseUrl;
const uploadedTestFiles = [];
let seekerToken;
let seeker2Token;
let ownerToken;
let owner2Token;
let adminToken;
let koraListingId;
let puneListingId;

async function call(pathname, options = {}) {
  const res = await fetch(`${baseUrl}${pathname}`, {
    method: options.method || 'GET',
    headers: {
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.body && !options.formData ? { 'Content-Type': 'application/json' } : {}),
    },
    body: options.formData ? options.formData : options.body ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  return { status: res.status, data };
}

async function registerUser(payload) {
  const res = await call('/auth/register', { method: 'POST', body: payload });
  assert.equal(res.status, 201, `registration failed: ${JSON.stringify(res.data)}`);
  return res.data;
}

async function loginUser(email, password) {
  const res = await call('/auth/login', { method: 'POST', body: { email, password } });
  assert.equal(res.status, 200, `login failed for ${email}: ${JSON.stringify(res.data)}`);
  return res.data;
}

function listingPayload(overrides = {}) {
  return {
    title: 'Test Listing',
    description: 'A real test listing created through the owner API.',
    rentMonthly: 9000,
    securityDeposit: 10000,
    city: 'Bengaluru',
    locality: 'Koramangala',
    roomType: 'private',
    furnishing: 'furnished',
    tenantSuitability: 'any',
    genderPreference: 'any',
    availableBeds: 1,
    totalOccupancy: 1,
    facilities: ['Wi-Fi'],
    availableFrom: '2026-01-05',
    availabilityStatus: 'available',
    showContactDetails: false,
    ...overrides,
  };
}

async function createListing(token, overrides) {
  const res = await call('/listings', { method: 'POST', token, body: listingPayload(overrides) });
  assert.equal(res.status, 201, `listing create failed: ${JSON.stringify(res.data)}`);
  return res.data.listing;
}

before(async () => {
  process.env.NODE_ENV = 'test';
  const baseUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/roomora';
  const testUri = baseUri.includes('roomora_test')
    ? baseUri
    : baseUri.replace(/\/[^/?]+(\?.*)?$/, '/roomora_test$1');
  await mongoose.connect(testUri, { serverSelectionTimeoutMS: 10000 });
  await mongoose.connection.dropDatabase();

  // Test-only fixture: one admin created directly (public registration cannot create admins).
  await User.create({
    name: 'Test Admin',
    email: 'admin@test.local',
    passwordHash: await bcrypt.hash('AdminPass@123', 10),
    role: 'admin',
    isActive: true,
  });

  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}/api`;

  // Real users created through the public registration API.
  seekerToken = (await registerUser({
    name: 'Test Seeker One', email: 'seeker1@test.local', password: 'TestPass@123',
    role: 'seeker', seekerType: 'student', city: 'Bengaluru',
    institutionOrWorkplace: 'Test University',
  })).token;
  seeker2Token = (await registerUser({
    name: 'Test Seeker Two', email: 'seeker2@test.local', password: 'TestPass@123',
    role: 'seeker', seekerType: 'professional', city: 'Pune',
    institutionOrWorkplace: 'Test IT Park',
  })).token;
  ownerToken = (await registerUser({
    name: 'Test Owner One', email: 'owner1@test.local', password: 'TestPass@123',
    role: 'owner', city: 'Bengaluru',
  })).token;
  owner2Token = (await registerUser({
    name: 'Test Owner Two', email: 'owner2@test.local', password: 'TestPass@123',
    role: 'owner', city: 'Pune',
  })).token;
  adminToken = (await loginUser('admin@test.local', 'AdminPass@123')).token;

  // Real listings created through the owner API (auto-approved, available).
  const kora = await createListing(ownerToken, {
    title: 'Sunlit Room near Test University',
    rentMonthly: 9500,
    facilities: ['Wi-Fi', 'Kitchen', 'Laundry', 'Attached Bathroom'],
    tenantSuitability: 'students',
  });
  koraListingId = kora.id;
  await createListing(ownerToken, {
    title: 'Shared Room near Koramangala Forum',
    roomType: 'shared', rentMonthly: 8500, totalOccupancy: 2,
    facilities: ['Wi-Fi', 'Kitchen'],
  });
  const pune = await createListing(owner2Token, {
    title: 'Twin Sharing near Test IT Park',
    city: 'Pune', locality: 'Hinjewadi Phase 1', roomType: 'shared',
    rentMonthly: 6800, totalOccupancy: 2, tenantSuitability: 'professionals',
    facilities: ['Wi-Fi', 'AC', 'Laundry', 'Parking'],
  });
  puneListingId = pune.id;
  await createListing(ownerToken, {
    title: 'Calm Room in HSR Layout',
    locality: 'HSR Layout', rentMonthly: 8400,
    facilities: ['Wi-Fi', 'Kitchen', 'Parking'],
  });
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  for (const url of uploadedTestFiles) {
    const filePath = path.join(config.uploadsDir, 'listings', path.basename(url));
    fs.rmSync(filePath, { force: true });
  }
  await mongoose.disconnect();
});

describe('Roomora End-to-End API & Security Suite', () => {
  let createdListingId;
  let conversationId;

  it('serves health check and listing metadata', async () => {
    const health = await call('/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.status, 'ok');

    const meta = await call('/listings/meta');
    assert.equal(meta.data.totalAvailable, 4);
    assert.ok(meta.data.cities.some((c) => c.city === 'Bengaluru'));
  });

  it('authenticates registered accounts and blocks admin self-registration', async () => {
    const login = await call('/auth/login', {
      method: 'POST',
      body: { email: 'seeker1@test.local', password: 'TestPass@123' },
    });
    assert.equal(login.status, 200);
    assert.equal(login.data.user.role, 'seeker');
    assert.ok(login.data.token);

    const regAdminAttempt = await call('/auth/register', {
      method: 'POST',
      body: {
        name: 'Sneaky User',
        email: 'sneaky@test.local',
        password: 'TestPass@123',
        role: 'admin',
      },
    });
    assert.equal(regAdminAttempt.status, 201);
    assert.equal(regAdminAttempt.data.user.role, 'seeker');

    const seekerCreateListing = await call('/listings', {
      method: 'POST',
      token: seekerToken,
      body: listingPayload({ title: 'Forbidden Listing' }),
    });
    assert.equal(seekerCreateListing.status, 403);
  });

  it('enforces role checks and ownership isolation on owner listings', async () => {
    const created = await createListing(ownerToken, {
      title: 'Quiet Garden Room near Koramangala BDA',
      locality: 'Koramangala',
      rentMonthly: 8800,
      showContactDetails: false,
      facilities: ['Wi-Fi', 'Kitchen'],
    });
    createdListingId = created.id;

    const otherOwnerEdit = await call(`/listings/${createdListingId}`, {
      method: 'PATCH',
      token: owner2Token,
      body: { rentMonthly: 1 },
    });
    assert.equal(otherOwnerEdit.status, 403);

    const otherOwnerDelete = await call(`/listings/${createdListingId}`, {
      method: 'DELETE',
      token: owner2Token,
    });
    assert.equal(otherOwnerDelete.status, 403);

    const updated = await call(`/listings/${createdListingId}`, {
      method: 'PATCH',
      token: ownerToken,
      body: { showContactDetails: false, rentMonthly: 8700 },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.listing.rentMonthly, 8700);

    const statusChange = await call(`/listings/${createdListingId}/status`, {
      method: 'PATCH',
      token: ownerToken,
      body: { availabilityStatus: 'paused' },
    });
    assert.equal(statusChange.status, 200);
    assert.equal(statusChange.data.availabilityStatus, 'paused');

    const detail = await call(`/listings/${createdListingId}`);
    assert.equal(detail.status, 200);
    assert.equal(detail.data.listing.owner.phone, '');
    assert.equal(detail.data.listing.owner.email, '');
  });

  it('validates photo uploads and rejects non-image files', async () => {
    const listing = await createListing(ownerToken, {
      title: 'Photo Test Studio near Koramangala',
      rentMonthly: 9200,
    });

    const pngBuffer = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c6360000000020001e221bc330000000049454e44ae426082',
      'hex'
    );
    const pngPath = path.join(os.tmpdir(), `roomora-test-${Date.now()}.png`);
    fs.writeFileSync(pngPath, pngBuffer);

    const form = new FormData();
    form.append('photos', new Blob([pngBuffer], { type: 'image/png' }), 'room.png');

    const uploadRes = await fetch(`${baseUrl}/listings/${listing.id}/photos`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerToken}` },
      body: form,
    });
    const uploadData = await uploadRes.json();
    assert.equal(uploadRes.status, 201);
    assert.ok(uploadData.photos[0].url.startsWith('/uploads/listings/'));
    uploadedTestFiles.push(uploadData.photos[0].url);
    fs.rmSync(pngPath, { force: true });

    const txtForm = new FormData();
    txtForm.append('photos', new Blob(['not an image'], { type: 'text/plain' }), 'evil.txt');
    const txtRes = await fetch(`${baseUrl}/listings/${listing.id}/photos`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerToken}` },
      body: txtForm,
    });
    assert.equal(txtRes.status, 400);
  });

  it('supports partial location search, filters, sorting, and live counts', async () => {
    const search = await call('/listings?q=Kora&maxRent=9500&facilities=Wi-Fi&sort=lowest_rent');
    assert.equal(search.status, 200);
    assert.ok(search.data.availableCount >= 2);
    assert.ok(search.data.listings.every((l) => l.rentMonthly <= 9500));
    assert.ok(search.data.listings.every((l) => l.facilities.includes('Wi-Fi')));
    const rents = search.data.listings.map((l) => l.rentMonthly);
    const sorted = [...rents].sort((a, b) => a - b);
    assert.deepEqual(rents, sorted);
  });

  it('handles seeker enquiries, owner replies, and private thread isolation', async () => {
    const convo = await call('/enquiries/conversations', {
      method: 'POST',
      token: seekerToken,
      body: {
        listingId: koraListingId,
        message: 'Hello, is this room available from January 5th?',
      },
    });
    assert.equal(convo.status, 201);
    conversationId = convo.data.conversationId;

    const reply = await call(`/enquiries/conversations/${conversationId}/messages`, {
      method: 'POST',
      token: ownerToken,
      body: { body: 'Yes, it is available. Would you like to visit this weekend?' },
    });
    assert.equal(reply.status, 201);

    const outsiderRead = await call(`/enquiries/conversations/${conversationId}`, {
      token: seeker2Token,
    });
    assert.equal(outsiderRead.status, 403);

    const ownerList = await call('/enquiries/conversations', { token: ownerToken });
    assert.equal(ownerList.status, 200);
    assert.ok(ownerList.data.conversations.some((c) => c.id === conversationId));
    assert.ok(ownerList.data.conversations.every((c) => c.listingId));
  });

  it('processes reports and admin moderation with audit logs', async () => {
    const report = await call('/reports', {
      method: 'POST',
      token: seekerToken,
      body: {
        targetType: 'listing',
        targetId: createdListingId,
        reason: 'Incorrect rent',
        details: 'Test report: rent shown does not match the visit quote.',
      },
    });
    assert.equal(report.status, 201);

    const moderate = await call(`/admin/listings/${createdListingId}/moderate`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'hidden', reason: 'Under review after user report' },
    });
    assert.equal(moderate.status, 200);

    const publicDetail = await call(`/listings/${createdListingId}`);
    assert.equal(publicDetail.status, 404);

    const audit = await call('/admin/audit-logs', { token: adminToken });
    assert.equal(audit.status, 200);
    assert.ok(audit.data.logs.some((log) => String(log.target_id) === String(createdListingId) && log.action === 'listing_hidden'));

    const restore = await call(`/admin/listings/${createdListingId}/moderate`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'approved', reason: 'Verified after review' },
    });
    assert.equal(restore.status, 200);
  });

  it('grounds AI assistant queries strictly in real database records', async () => {
    const ai = await call('/ai/assist', {
      method: 'POST',
      token: seekerToken,
      body: { prompt: 'Find a furnished shared room in Pune under ₹8,000 with Wi-Fi' },
    });
    assert.equal(ai.status, 200);
    assert.equal(ai.data.mode, 'search');
    assert.ok(ai.data.listings.length >= 1);
    assert.ok(ai.data.listings.some((r) => r.id === puneListingId));
    assert.ok(ai.data.listings.every((r) => r.city === 'Pune' && r.rentMonthly <= 8000));
  });
});
