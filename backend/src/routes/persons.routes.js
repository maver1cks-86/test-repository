const express = require('express');
const router = express.Router();
const { getPersons, getPersonById } = require('../controllers/achievements.controller');

router.get('/', getPersons);
router.get('/:id', getPersonById);

module.exports = router;
