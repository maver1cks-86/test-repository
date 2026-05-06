const { OAuth2Client } = require('google-auth-library');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const allowedGoogleDomain = (process.env.GOOGLE_ALLOWED_DOMAIN || 'vnrvjiet.in').toLowerCase();

/** Student roll-no: starts with 5 digits then a letter. Everything else = faculty. */
function detectRoleFromEmail(email) {
  const localPart = (email || '').split('@')[0];
  return /^\d{5}[a-z]/i.test(localPart) ? 'student' : 'faculty';
}

let usersHasGoogleIdColumn;

const hasGoogleIdColumn = async () => {
  if (typeof usersHasGoogleIdColumn === 'boolean') {
    return usersHasGoogleIdColumn;
  }

  const columnCheck = await pool.query(
    `
      SELECT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'users'
          AND column_name = 'google_id'
      ) AS has_google_id
    `
  );

  usersHasGoogleIdColumn = Boolean(columnCheck.rows[0]?.has_google_id);
  return usersHasGoogleIdColumn;
};

const generateGoogleUserPasswordHash = async () => {
  const saltRounds = 10;
  const randomSecret = crypto.randomBytes(32).toString('hex');
  return bcrypt.hash(`google-oauth:${randomSecret}`, saltRounds);
};

const googleLogin = async (req, res, next) => {
  try {
    const { idToken } = req.body;

    if (!idToken) {
      console.log('Google Auth Error: idToken is missing');
      return res.status(400).json({
        success: false,
        message: 'Google ID Token is required'
      });
    }

    console.log('Verifying Google ID Token...');
    // Verify the ID token from Google
    const ticket = await client.verifyIdToken({
      idToken: idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
      // Allow for a 1-minute clock skew to prevent "Token used too early" errors
      clockSkewSeconds: 60 
    });

    const payload = ticket.getPayload();
    const email = payload?.email?.toLowerCase();
    const emailVerified = payload?.email_verified === true;
    const isAllowedDomain = Boolean(email && email.endsWith(`@${allowedGoogleDomain}`));

    console.log('Token verified for email:', email);

    if (!email || !emailVerified || !isAllowedDomain) {
      return res.status(403).json({
        success: false,
        message: `Only verified @${allowedGoogleDomain} Google accounts are allowed`
      });
    }

    const { sub: googleId, name, picture } = payload;

    const supportsGoogleId = await hasGoogleIdColumn();

    // Check existing user. Prefer google_id when the column exists, otherwise fallback to email.
    let result = supportsGoogleId
      ? await pool.query(
          'SELECT * FROM users WHERE google_id = $1 OR email = $2',
          [googleId, email]
        )
      : await pool.query('SELECT * FROM users WHERE email = $1', [email]);

    let user;

    if (result.rows.length === 0) {
      // Create new user — detect role from email (student roll-no vs faculty name pattern)
      const passwordHash = await generateGoogleUserPasswordHash();
      const detectedRole = detectRoleFromEmail(email);
      const insertResult = supportsGoogleId
        ? await pool.query(
            'INSERT INTO users (email, password, google_id, role) VALUES ($1, $2, $3, $4) RETURNING *',
            [email, passwordHash, googleId, detectedRole]
          )
        : await pool.query(
            'INSERT INTO users (email, password, role) VALUES ($1, $2, $3) RETURNING *',
            [email, passwordHash, detectedRole]
          );
      user = insertResult.rows[0];
    } else {
      user = result.rows[0];
      
      // Update google_id if it was null (existing email/password user logging in with Google for the first time)
      if (supportsGoogleId && !user.google_id) {
        await pool.query(
          'UPDATE users SET google_id = $1 WHERE id = $2',
          [googleId, user.id]
        );
        user.google_id = googleId;
      }
    }

    // Generate JWT token
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name || name || email.split('@')[0], // Fallback name
        role: user.role,
        picture: picture
      }
    });
  } catch (error) {
    console.error('--- GOOGLE AUTH ERROR START ---');
    console.error('Error Name:', error.name);
    console.error('Error Message:', error.message);
    console.error('Error Stack:', error.stack);
    console.error('--- GOOGLE AUTH ERROR END ---');

    if (error.message && error.message.includes('Token')) {
      return res.status(401).json({
        success: false,
        message: 'Invalid Google ID Token: ' + error.message
      });
    }
    res.status(500).json({
      success: false,
      message: 'Internal Server Error during Google Auth: ' + error.message
    });
  }
};

module.exports = {
  googleLogin
};
