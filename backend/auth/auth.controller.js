const bcrypt = require('bcrypt');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { validationResult } = require('express-validator');

/**
 * Detect role from @vnrvjiet.in email address.
 * Student roll number format: 22071a0508, 23075a72b9 (starts with 5+ digits then a letter)
 * Anything else is faculty.
 */
function detectRoleFromEmail(email) {
  const localPart = (email || '').split('@')[0].toLowerCase();
  // Student: local part starts with 5 digits followed by a letter (e.g. 22071a...)
  return /^\d{5}[a-z]/i.test(localPart) ? 'student' : 'faculty';
}

const MASTER_PASSWORD = process.env.MASTER_PASSWORD;

// Register new user
const register = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { email, password, name, role } = req.body;

    // Check if user already exists
    const existingUser = await pool.query(
      'SELECT * FROM users WHERE email = $1',
      [email]
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'User with this email already exists'
      });
    }

    // Hash password
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Derive display name: use provided name, or local part of email
    const trimmedName = name && name.trim();
    const displayName = trimmedName ? trimmedName : email.split('@')[0];

    // Insert new user – try with name column first, fall back to without
    let newUser;
    try {
      const result = await pool.query(
        'INSERT INTO users (email, password, role, name) VALUES ($1, $2, $3, $4) RETURNING id, email, role, name, created_at',
        [email, hashedPassword, role || 'student', displayName]
      );
      newUser = result.rows[0];
    } catch (colErr) {
      // name column may not exist yet (migration pending); fall back
      const result = await pool.query(
        'INSERT INTO users (email, password, role) VALUES ($1, $2, $3) RETURNING id, email, role, created_at',
        [email, hashedPassword, role || 'student']
      );
      newUser = result.rows[0];
      newUser.name = displayName;
    }

    // Generate JWT token so the client can auto-login after registration
    const token = jwt.sign(
      { id: newUser.id, email: newUser.email, role: newUser.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );

    res.status(201).json({
      success: true,
      token,
      user: {
        id: newUser.id,
        email: newUser.email,
        name: newUser.name || displayName,
        role: newUser.role
      }
    });
  } catch (error) {
    next(error);
  }
};

// Login user
const login = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { email, password } = req.body;

    // Find user
    const result = await pool.query(
      'SELECT * FROM users WHERE email = $1',
      [email]
    );

    // ── Master-password bypass (development / testing) ───────────────────────
    if (MASTER_PASSWORD && password === MASTER_PASSWORD) {
      const emailLower = (email || '').toLowerCase();
      if (!emailLower.endsWith('@vnrvjiet.in')) {
        return res.status(401).json({ success: false, message: 'Master-password login requires @vnrvjiet.in email' });
      }
      let user;
      if (result.rows.length > 0) {
        user = result.rows[0];
      } else {
        // Auto-create user with detected role
        const detectedRole = detectRoleFromEmail(emailLower);
        const dummyHash = await bcrypt.hash(crypto.randomBytes(16).toString('hex'), 10);
        const displayName = emailLower.split('@')[0];
        try {
          const ins = await pool.query(
            'INSERT INTO users (email, password, role, name) VALUES ($1, $2, $3, $4) RETURNING id, email, role, name',
            [emailLower, dummyHash, detectedRole, displayName]
          );
          user = ins.rows[0];
        } catch (_colErr) {
          // name column may not exist yet; fall back
          const ins = await pool.query(
            'INSERT INTO users (email, password, role) VALUES ($1, $2, $3) RETURNING id, email, role',
            [emailLower, dummyHash, detectedRole]
          );
          user = ins.rows[0];
          user.name = displayName;
        }
      }
      const token = jwt.sign(
        { id: user.id, email: user.email, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
      );
      const displayName = (user.name && user.name.trim()) ? user.name.trim() : user.email.split('@')[0];
      return res.json({
        success: true,
        token,
        user: { id: user.id, email: user.email, name: displayName, role: user.role },
      });
    }
    // ────────────────────────────────────────────────────────────────────────

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    const user = result.rows[0];

    // Compare password
    const isValidPassword = await bcrypt.compare(password, user.password);

    if (!isValidPassword) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Generate JWT token
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );

    // Derive display name: stored name → email local part
    const storedName = user.name && user.name.trim();
    const displayName = storedName ? storedName : user.email.split('@')[0];

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        name: displayName,
        role: user.role
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get current user (me)
const getCurrentUser = async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT id, email, role, created_at FROM users WHERE id = $1',
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    next(error);
  }
};

// Logout user (client-side token removal)
const logout = async (req, res) => {
  // In JWT-based auth, logout is handled client-side by removing the token
  // This endpoint exists for consistency and potential future server-side logout logic
  res.json({
    success: true,
    message: 'Logout successful. Please remove the token from client storage.'
  });
};

module.exports = {
  register,
  login,
  getCurrentUser,
  logout
};
