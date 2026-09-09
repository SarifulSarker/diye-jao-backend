// utils/cloudinary-upload.ts

import cloudinary from '../config/cloudinary.config';

export async function uploadToCloudinary(
  fileBuffer: Buffer,
  folder: string,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
      },
      (error, result) => {
        if (error) return reject(error);

        resolve(result!.secure_url);
      },
    );

    stream.end(fileBuffer);
  });
}

export async function deleteFromCloudinary(imageUrl: string): Promise<void> {
  return new Promise((resolve, reject) => {
    try {
      const url = new URL(imageUrl);

      // /image/upload/v123456789/food-chai/profile-images/abc123.jpg
      const pathname = url.pathname;

      const uploadIndex = pathname.indexOf('/upload/');

      if (uploadIndex === -1) {
        return resolve();
      }

      let publicId = pathname.substring(uploadIndex + '/upload/'.length);

      // Remove version: v123456789/
      publicId = publicId.replace(/^v\d+\//, '');

      // Remove extension
      publicId = publicId.replace(/\.[^/.]+$/, '');

      cloudinary.uploader.destroy(
        publicId,
        {
          resource_type: 'image',
        },
        (error) => {
          if (error) {
            return reject(error);
          }

          resolve();
        },
      );
    } catch (error) {
      reject(error);
    }
  });
}
