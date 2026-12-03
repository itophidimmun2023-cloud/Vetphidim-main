import jwt from 'jsonwebtoken';

const ISSUER = 'phidim-municipality-auth';
const AUDIENCE = 'phidim-municipality-api';

const getSecret = () => {
  const secret = process.env.AUTH_JWT_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    const error = new Error('AUTH_JWT_SECRET must be set to a random value of at least 32 characters.');
    error.statusCode = 503;
    throw error;
  }
  return secret;
};

export const createAccessToken = (user) =>
  jwt.sign({}, getSecret(), {
    subject: user._id.toString(),
    issuer: ISSUER,
    audience: AUDIENCE,
    expiresIn: '12h',
  });

export const isMongoAccessToken = (token) => {
  const payload = jwt.decode(token);
  return (
    payload &&
    typeof payload === 'object' &&
    payload.iss === ISSUER &&
    payload.aud === AUDIENCE
  );
};

export const verifyAccessToken = (token) => {
  const payload = jwt.verify(token, getSecret(), {
    issuer: ISSUER,
    audience: AUDIENCE,
  });
  if (!payload.sub) {
    throw new Error('Invalid application access token.');
  }
  return payload;
};
