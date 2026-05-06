const express = require('express');
const router = express.Router();
const {
  getProjects,
  getStats,
  getProjectByBatch,
  getProjectById,
  getStudentByRollNo,
  getGuide,
  updateProjectByBatch,
  updateProjectById,
  deleteProjectByBatch,
  deleteProjectById,
  createProject,
  validateProject,
  updateStudent,
  deleteStudent,
  addStudent,
} = require('../controllers/academicProjects.controller');
const { verifyToken, authorizeRole } = require('../middleware/auth.middleware');
const { upload } = require('../middleware/upload.middleware');

router.get('/', getProjects);
router.get('/stats', getStats);
router.get('/student/:rollNo', getStudentByRollNo);
router.get('/guide/:guideName', getGuide);
router.get('/batch/:batchId', getProjectByBatch);
router.get('/:id', getProjectById);

// File upload endpoint — authenticated users only
router.post('/upload', verifyToken, upload.single('file'), (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }
    const backendUrl = (process.env.BACKEND_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    const url = `${backendUrl}/uploads/academic-projects/${req.file.filename}`;
    res.json({
      success: true,
      data: { url, filename: req.file.filename, originalName: req.file.originalname, size: req.file.size },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', verifyToken, authorizeRole('admin'), createProject);
router.post('/:id/add-student', verifyToken, authorizeRole('admin', 'faculty'), addStudent);
router.put('/batch/:batchId', verifyToken, authorizeRole('admin'), updateProjectByBatch);
router.put('/:id', verifyToken, authorizeRole('admin', 'faculty'), updateProjectById);
router.patch('/student/:id', verifyToken, authorizeRole('admin', 'faculty'), updateStudent);
router.patch('/:id/validate', verifyToken, authorizeRole('admin', 'faculty'), validateProject);
router.delete('/student/:id', verifyToken, authorizeRole('admin', 'faculty'), deleteStudent);
router.delete('/batch/:batchId', verifyToken, authorizeRole('admin'), deleteProjectByBatch);
router.delete('/:id', verifyToken, authorizeRole('admin'), deleteProjectById);

module.exports = router;
