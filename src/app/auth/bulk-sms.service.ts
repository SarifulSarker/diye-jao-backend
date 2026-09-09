// src/services/bulk-sms.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

@Injectable()
export class BulkSmsService {
  private readonly logger = new Logger(BulkSmsService.name);

  constructor(private readonly configService: ConfigService) {}

  async sendOtp(phone: string, otp: string): Promise<boolean> {
    try {
      const apiKey = this.configService.get<string>('BULK_SMS_API_KEY');
      const senderId = this.configService.get<string>('BULK_SMS_SENDER_ID');

      // Bangladesh format — 880 prefix
      const formattedPhone = phone.startsWith('0') ? `88${phone}` : phone;

      const message = `Diye-Jao OTP is: ${otp}. Valid for 5 minutes.`;
      const response = await axios.post('http://bulksmsbd.net/api/smsapi', {
        api_key: apiKey,
        senderid: senderId,
        number: formattedPhone,
        message,
      });

      this.logger.log(
        `SMS sent to ${formattedPhone}: ${JSON.stringify(response.data)}`,
      );

      // BulkSMS success response check
      if (response.data?.response_code === 202) {
        return true;
      }

      this.logger.warn(
        `SMS API unexpected response: ${JSON.stringify(response.data)}`,
      );
      return false;
    } catch (error) {
      this.logger.error(`Failed to send SMS to ${phone}`, error?.message);
      return false; // SMS fail হলেও signup block করবো না
    }
  }
}
