import jwt from 'jsonwebtoken';

const issuer = 'hireflow-api';
const audience = 'hireflow-client';

export function generateToken(userId, { JWT_SECRET, JWT_EXPIRES_IN }) {
  return jwt.sign({}, JWT_SECRET, {
    subject: String(userId), algorithm: 'HS256', expiresIn: JWT_EXPIRES_IN, issuer, audience,
  });
}

export function verifyToken(token, secret) {
  const payload = jwt.verify(token, secret, { algorithms: ['HS256'], issuer, audience });
  if (!payload.exp || !/^[a-f0-9]{24}$/i.test(payload.sub ?? '')) throw new Error('Invalid token');
  return payload.sub;
}
