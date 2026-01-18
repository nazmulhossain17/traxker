require('dotenv').config();
const express = require('express');
const multer = require('multer');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const morgan = require('morgan');

const app = express();
const PORT = 3000;
const UPLOAD_DIR = path.join(__dirname, '../uploads');

// Ensure folders exist
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Serve uploaded images statically
app.use('/images', express.static(UPLOAD_DIR));
app.use(morgan('dev'));
app.use(cors());

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Invalid file type'));
  }
});

// Helper: generate unique + URL-safe filename
const generateFilename = (originalName) => {
  const ext = path.extname(originalName);
  let name = path.basename(originalName, ext);

  // Remove spaces & special chars
  name = name.replace(/[^a-zA-Z0-9-]/g, '-');
  name = name.replace(/-+/g, '-');
  name = name.replace(/^-|-$/g, '');

  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 8);

  return `${name}-${timestamp}-${random}${ext.toLowerCase()}`;
};

// Upload endpoint - FIXED to accept both 'image' (singular) and 'images' (plural)
app.post('/api/upload', (req, res) => {
  // Use multer.any() to accept any field name, or use multer.fields()
  const uploadHandler = upload.fields([
    { name: 'image', maxCount: 1 },    // For Electron app (singular)
    { name: 'images', maxCount: 10 }   // For multiple uploads (plural)
  ]);

  uploadHandler(req, res, async (err) => {
    if (err) {
      console.error('Multer error:', err);
      return res.status(400).json({ error: err.message });
    }

    try {
      // Get files from either 'image' or 'images' field
      const files = req.files?.image || req.files?.images || [];
      
      if (files.length === 0) {
        return res.status(400).json({ error: 'No files uploaded' });
      }

      const uploaded = [];

      for (let file of files) {
        const filename = generateFilename(file.originalname);
        const filepath = path.join(UPLOAD_DIR, filename);

        // Optional: Parse transformation params from query
        const { w, h, f, q = 90 } = req.query;
        let image = sharp(file.buffer);
        const metadata = await image.metadata();

        if (w || h) {
          image = image.resize({
            width: w ? parseInt(w) : null,
            height: h ? parseInt(h) : null,
            fit: 'cover',
            withoutEnlargement: true
          });
        }

        if (f === 'webp') image = image.webp({ quality: parseInt(q) });
        if (f === 'avif') image = image.avif({ quality: parseInt(q) });
        if (f === 'jpeg' || f === 'jpg') image = image.jpeg({ quality: parseInt(q) });

        await image.toFile(filepath);

        const url = `${req.protocol}://${req.get('host')}/images/${filename}`;

        uploaded.push({
          public_id: filename.split('.')[0],
          secure_url: url,
          url,
          width: w ? parseInt(w) : metadata.width,
          height: h ? parseInt(h) : metadata.height,
          format: f || metadata.format,
          bytes: fs.statSync(filepath).size,
          original_filename: file.originalname,
          created_at: new Date().toISOString()
        });
      }

      // Return single object if only one file, array if multiple
      res.json({
        success: true,
        data: uploaded.length === 1 ? uploaded[0] : uploaded,
        // Also return 'url' at root level for backward compatibility
        url: uploaded[0]?.url
      });
    } catch (err) {
      console.error('Processing error:', err);
      res.status(500).json({ error: err.message || 'Upload failed' });
    }
  });
});

// Health check
app.get('/', (req, res) => {
  res.json({ message: 'Mini Cloudinary is running 🚀' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Global error:', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Upload endpoint: POST http://localhost:${PORT}/api/upload`);
  console.log(`Accepts field names: 'image' (single) or 'images' (multiple)`);
  console.log(`Image URL example: http://localhost:${PORT}/images/yourfile.jpg`);
});