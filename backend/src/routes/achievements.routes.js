const express = require('express');
const router = express.Router();
const { verifyToken } = require('../../middleware/auth.middleware');
const { authorizeRole } = require('../../middleware/role.middleware');
const ctrl = require('../controllers/achievements.controller');

// Public read routes
router.get('/stats', ctrl.getStats);
router.get('/filters', ctrl.getFilters);
router.get('/export', ctrl.exportAchievements);
router.get('/', ctrl.getAllAchievements);
router.get('/:id', ctrl.getAchievementById);

// Protected write routes (admin or faculty)
router.post('/', verifyToken, authorizeRole('admin', 'faculty'), ctrl.createAchievement);
router.put('/:id', verifyToken, authorizeRole('admin', 'faculty'), ctrl.updateAchievement);
router.delete('/:id', verifyToken, authorizeRole('admin'), ctrl.deleteAchievement);

module.exports = router;
