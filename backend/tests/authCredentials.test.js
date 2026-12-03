import assert from 'node:assert/strict';
import test from 'node:test';
import User from '../models/User.js';
import { loginWithPassword } from '../controllers/authController.js';
import { createAccessToken, isMongoAccessToken, verifyAccessToken } from '../services/authTokenService.js';
import { hashPassword, verifyPassword } from '../services/passwordService.js';

const createResponse = () => ({
  statusCode: 200,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test('password hashes verify only the original password', async () => {
  const hash = await hashPassword('correct horse battery staple');

  assert.notEqual(hash, 'correct horse battery staple');
  assert.equal(await verifyPassword('correct horse battery staple', hash), true);
  assert.equal(await verifyPassword('wrong password', hash), false);
});

test('password login distinguishes MongoDB accounts from legacy Firebase accounts', async () => {
  const originalSecret = process.env.AUTH_JWT_SECRET;
  const originalFindOne = User.findOne;
  process.env.AUTH_JWT_SECRET = 'test-secret-with-at-least-thirty-two-characters';

  try {
    const user = {
      _id: '507f1f77bcf86cd799439011',
      passwordHash: await hashPassword('mongo-password'),
      isActive: true,
    };
    User.findOne = () => ({ select: async () => user });

    const validResponse = createResponse();
    await loginWithPassword(
      { body: { email: 'person@example.test', password: 'mongo-password' } },
      validResponse
    );
    assert.equal(validResponse.statusCode, 200);
    assert.equal(verifyAccessToken(validResponse.body.token).sub, user._id);

    const invalidResponse = createResponse();
    await loginWithPassword(
      { body: { email: 'person@example.test', password: 'wrong-password' } },
      invalidResponse
    );
    assert.equal(invalidResponse.statusCode, 401);

    User.findOne = () => ({ select: async () => ({ firebaseUid: 'legacy-firebase-uid' }) });
    const legacyResponse = createResponse();
    await loginWithPassword(
      { body: { email: 'legacy@example.test', password: 'legacy-password' } },
      legacyResponse
    );
    assert.equal(legacyResponse.statusCode, 409);
    assert.equal(legacyResponse.body.code, 'LEGACY_FIREBASE_AUTH');
  } finally {
    User.findOne = originalFindOne;
    if (originalSecret === undefined) {
      delete process.env.AUTH_JWT_SECRET;
    } else {
      process.env.AUTH_JWT_SECRET = originalSecret;
    }
  }
});

test('application access tokens identify and verify MongoDB sessions', () => {
  const originalSecret = process.env.AUTH_JWT_SECRET;
  process.env.AUTH_JWT_SECRET = 'test-secret-with-at-least-thirty-two-characters';

  try {
    const token = createAccessToken({ _id: '507f1f77bcf86cd799439011' });

    assert.equal(isMongoAccessToken(token), true);
    assert.equal(verifyAccessToken(token).sub, '507f1f77bcf86cd799439011');
  } finally {
    if (originalSecret === undefined) {
      delete process.env.AUTH_JWT_SECRET;
    } else {
      process.env.AUTH_JWT_SECRET = originalSecret;
    }
  }
});
