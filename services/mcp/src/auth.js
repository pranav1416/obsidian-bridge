// services/mcp/src/auth.js
import { timingSafeEqual, createHash } from 'crypto';

/**
 * Express middleware that requires a valid Bearer token.
 * Uses timing-safe comparison to prevent timing attacks.
 * @param {string} expectedToken
 */
export function bearerAuth(expectedToken) {
  const expected = createHash('sha256').update(expectedToken).digest();

  return (req, res, next) => {
    const header = req.headers['authorization'] ?? '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({ error: 'Missing or malformed Authorization header' });
    }

    const actual = createHash('sha256').update(token).digest();
    const valid = expected.length === actual.length &&
      timingSafeEqual(expected, actual);

    if (!valid) {
      return res.status(401).json({ error: 'Invalid token' });
    }

    next();
  };
}
