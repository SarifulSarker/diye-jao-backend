import { Injectable, Logger } from '@nestjs/common';
import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';

@Injectable()
export class FirebaseAdminService {
  private readonly logger = new Logger(FirebaseAdminService.name);

  constructor() {
    if (getApps().length === 0) {
      initializeApp({
        credential: applicationDefault(),
        projectId: 'diyejao',
      });

      this.logger.log('Firebase Admin SDK initialized');
    }
  }

  get messaging() {
    return getMessaging();
  }
}
