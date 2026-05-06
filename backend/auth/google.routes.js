const express = require('express');
const router = express.Router();
const googleController = require('./google.controller');

// @route   POST /api/auth/google
// @desc    Login/Register with Google
// @access  Public
router.post('/', googleController.googleLogin);

module.exports = router;
