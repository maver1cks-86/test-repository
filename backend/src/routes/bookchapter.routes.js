const express = require('express');
const router = express.Router();
const { getAll, getOne, create, update, remove } = require('../controllers/bookchapter.controller');
const { verifyToken, authorizeRole } = require('../middleware/auth.middleware');

router.get('/', getAll);
router.get('/:id', getOne);
router.post('/', verifyToken, authorizeRole('admin', 'faculty'), create);
router.put('/:id', verifyToken, authorizeRole('admin', 'faculty'), update);
router.delete('/:id', verifyToken, authorizeRole('admin'), remove);

module.exports = router;
