// utils/file-validator.ts
import { BadRequestException } from '@nestjs/common';

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

export class ImageFileValidator {
  async isValid(file: Express.Multer.File) {
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      return {
        isValid: false,
        message: 'Only JPEG, PNG, or WEBP images are allowed',
        file: file.originalname,
      };
    }

    if (file.size > MAX_FILE_SIZE) {
      return {
        isValid: false,
        message: 'File size must be under 5MB',
        file: file.originalname,
      };
    }

    return { isValid: true };
  }
}
