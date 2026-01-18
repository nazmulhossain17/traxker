// src/middleware/upload.ts
import multer from 'multer';
import path from 'path';
import fs from 'fs';

const createUserFolderName = (name: string, employeeId: string, department: string) => {
  const safeName = name.replace(/[^a-zA-Z0-9 ]/g, '').trim();
  const safeDept = department.replace(/[^a-zA-Z0-9]/g, '');
  return `${safeName}-${employeeId}-${safeDept}`;
};

const storage = multer.diskStorage({
  destination: (req: any, file, cb) => {
    try {
      const user = (req as any).user;
      if (!user) {
        return cb(new Error('User not authenticated'), '');
      }

      const folderName = createUserFolderName(user.name, user.employeeId, user.department);
      const uploadPath = path.join(process.cwd(), 'uploads', folderName);

      if (!fs.existsSync(uploadPath)) {
        fs.mkdirSync(uploadPath, { recursive: true });
      }

      cb(null, uploadPath);
    } catch (error) {
      cb(error instanceof Error ? error : new Error('Upload error'), '');
    }
  },

  filename: (req, file, cb) => {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const ext = path.extname(file.originalname) || '.png';
    cb(null, `screenshot-${timestamp}${ext}`);
  },
});

export const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    allowed.includes(file.mimetype) ? cb(null, true) : cb(new Error('Invalid file type'));
  },
});