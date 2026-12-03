import assert from 'node:assert/strict';
import test from 'node:test';
import { handler, normalizeNetlifyPath } from '../netlify/functions/api.js';

test('Netlify function paths map to the existing API routes', () => {
  assert.equal(normalizeNetlifyPath('/api/auth/login'), '/api/auth/login');
  assert.equal(normalizeNetlifyPath('/.netlify/functions/api/auth/login'), '/api/auth/login');
  assert.equal(normalizeNetlifyPath('/.netlify/functions/api/api/auth/login'), '/api/auth/login');
  assert.equal(normalizeNetlifyPath('/.netlify/functions/api'), '/api');
});

test('Netlify handler forwards requests to the REST API', async () => {
  const response = await handler({
    path: '/.netlify/functions/api/system/status',
    httpMethod: 'GET',
    headers: { host: 'example.netlify.app' },
    queryStringParameters: {},
    body: null,
    isBase64Encoded: false,
  }, {});

  assert.equal(response.statusCode, 200);
  assert.equal(JSON.parse(response.body).ok, true);
});
