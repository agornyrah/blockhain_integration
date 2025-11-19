const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { requireAuth } = require('../middleware/auth');
const { db } = require('../db');

const router = express.Router();

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, '../uploads');
const documentsDir = path.join(uploadsDir, 'documents');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
if (!fs.existsSync(documentsDir)) {
  fs.mkdirSync(documentsDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, documentsDir);
  },
  filename: (req, file, cb) => {
    // Generate unique filename with timestamp and user ID
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const userId = req.session.user ? req.session.user.id : 'unknown';
    const filename = `${userId}-${uniqueSuffix}-${file.originalname}`;
    cb(null, filename);
  }
});

// File filter for allowed document types
const fileFilter = (req, file, cb) => {
  const allowedTypes = {
    'application/pdf': 'pdf',
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg', 
    'image/png': 'png'
  };

  if (allowedTypes[file.mimetype]) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only PDF, JPG, and PNG files are allowed.'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

// Upload documents for property registration
router.post('/documents', requireAuth, upload.fields([
  { name: 'sitePlan', maxCount: 1 },
  { name: 'indenture', maxCount: 1 }
]), (req, res) => {
  try {
    console.log('File upload request:', req.files);
    console.log('Request body:', req.body);

    const uploadedFiles = {};
    
    if (req.files.sitePlan) {
      uploadedFiles.sitePlan = {
        filename: req.files.sitePlan[0].filename,
        originalName: req.files.sitePlan[0].originalname,
        path: req.files.sitePlan[0].path,
        size: req.files.sitePlan[0].size,
        mimetype: req.files.sitePlan[0].mimetype
      };
    }

    if (req.files.indenture) {
      uploadedFiles.indenture = {
        filename: req.files.indenture[0].filename,
        originalName: req.files.indenture[0].originalname,
        path: req.files.indenture[0].path,
        size: req.files.indenture[0].size,
        mimetype: req.files.indenture[0].mimetype
      };
    }

    res.json({
      success: true,
      files: uploadedFiles,
      message: 'Files uploaded successfully'
    });

  } catch (error) {
    console.error('File upload error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'File upload failed'
    });
  }
});

// Serve uploaded documents (with authentication)
router.get('/documents/:filename', requireAuth, (req, res) => {
  const filename = req.params.filename;
  const filePath = path.join(documentsDir, filename);

  // Check if file exists
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ success: false, error: 'File not found' });
  }

  // Security check: ensure the file belongs to the current user or user is admin
  const userId = req.session.user.id;
  const userRole = req.session.user.role;
  
  // Extract user ID from filename (format: userId-timestamp-randomnumber-originalname)
  const fileUserId = filename.split('-')[0];
  
  if (fileUserId !== userId.toString() && !['admin', 'commissioner'].includes(userRole)) {
    return res.status(403).json({ success: false, error: 'Access denied' });
  }

  // Set appropriate headers
  const ext = path.extname(filename).toLowerCase();
  let contentType = 'application/octet-stream';
  
  if (ext === '.pdf') contentType = 'application/pdf';
  else if (ext === '.jpg' || ext === '.jpeg') contentType = 'image/jpeg';
  else if (ext === '.png') contentType = 'image/png';

  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
  
  // Stream the file
  const fileStream = fs.createReadStream(filePath);
  fileStream.pipe(res);
});

// Delete uploaded document
router.delete('/documents/:filename', requireAuth, (req, res) => {
  const filename = req.params.filename;
  const filePath = path.join(documentsDir, filename);

  // Security check: ensure the file belongs to the current user or user is admin
  const userId = req.session.user.id;
  const userRole = req.session.user.role;
  const fileUserId = filename.split('-')[0];
  
  if (fileUserId !== userId.toString() && !['admin', 'commissioner'].includes(userRole)) {
    return res.status(403).json({ success: false, error: 'Access denied' });
  }

  // Check if file exists and delete it
  if (fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
      res.json({ success: true, message: 'File deleted successfully' });
    } catch (error) {
      console.error('File deletion error:', error);
      res.status(500).json({ success: false, error: 'Failed to delete file' });
    }
  } else {
    res.status(404).json({ success: false, error: 'File not found' });
  }
});

module.exports = router;
