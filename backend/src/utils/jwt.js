const jwt = require('jsonwebtoken');

const JWT_SECRET         = process.env.JWT_SECRET;
const JWT_EXPIRES_IN     = process.env.JWT_EXPIRES_IN     || '15m';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;
const JWT_REFRESH_EXPIRES = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

/**
 * Generate access token (short-lived)
 */
const generateAccessToken = (payload) => {
  if (!JWT_SECRET) throw new Error('JWT_SECRET not configured');
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
};

/**
 * Generate refresh token (long-lived)
 */
const generateRefreshToken = (payload) => {
  if (!JWT_REFRESH_SECRET) throw new Error('JWT_REFRESH_SECRET not configured');
  return jwt.sign(payload, JWT_REFRESH_SECRET, { expiresIn: JWT_REFRESH_EXPIRES });
};

/**
 * Verify access token — throws on invalid/expired
 */
const verifyAccessToken = (token) => {
  return jwt.verify(token, JWT_SECRET);
};

/**
 * Verify refresh token
 */
const verifyRefreshToken = (token) => {
  return jwt.verify(token, JWT_REFRESH_SECRET);
};

/**
 * Decode token without verifying (for logging purposes only)
 */
const decodeToken = (token) => jwt.decode(token);

/**
 * Get expiry in ms from JWT_REFRESH_EXPIRES_IN string (e.g. "7d")
 */
const getRefreshExpiryMs = () => {
  const str = JWT_REFRESH_EXPIRES;
  const unit = str.slice(-1);
  const val  = parseInt(str.slice(0, -1));
  const map  = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return val * (map[unit] || 86400000);
};

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  decodeToken,
  getRefreshExpiryMs,
};
