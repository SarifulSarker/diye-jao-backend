import { Body, Controller, Post, Query, Req, Res } from '@nestjs/common';
import { AuthService } from './auth.service';
import {
  CreateUserDto,
  LoginDto,
  RegisterPushTokenDto,
  ResetPasswordDto,
  SendForgetPasswordOtpDto,
  VerifyForgetPasswordOtpDto,
  VerifySignupOtpDto,
} from './dto/auth.dto';
import { Response } from 'express';
import { GetIssuer, PublicRoute } from '@app/decorators';
import { Users } from '@prisma/client';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @PublicRoute()
  @Post('signup')
  async signUp(@Body() createUserDto: CreateUserDto) {
    return this.authService.signUp(createUserDto);
  }

  @PublicRoute()
  @Post('login')
  async login(@Body() dto: LoginDto, @Res() res: Response) {
    const result = await this.authService.login(dto, false);

    return res.status(result.status).send(result);
  }

  @Post('logout')
  async logout(
    @Req() req: Request,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
    @Query('deviceId') deviceId?: string,
  ) {
    const token = req.headers['authorization']?.split(' ')[1];
    const refreshToken = req.headers['x-refresh-token'];

    const result = await this.authService.logout({
      token,
      refreshToken: refreshToken as string,
      deviceId,
      issuer,
    });

    return res.status(result.status).send(result);
  }

  @PublicRoute()
  @Post('signup/verify-otp')
  async verifySignupOtp(@Body() verifySignupOtpDto: VerifySignupOtpDto) {
    return this.authService.verifySignupOtp(
      verifySignupOtpDto.phone,
      verifySignupOtpDto.otp,
    );
  }

  @PublicRoute()
  @Post('forget-password/send-otp')
  async sendForgetPasswordOtp(@Body() dto: SendForgetPasswordOtpDto) {
    return this.authService.sendForgetPasswordOtp(dto.phone);
  }

  @PublicRoute()
  @Post('forget-password/verify-otp')
  async verifyForgetPasswordOtp(@Body() dto: VerifyForgetPasswordOtpDto) {
    return this.authService.verifyForgetPasswordOtp(dto.phone, dto.otp);
  }

  @PublicRoute()
  @Post('forget-password/reset')
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @Post('push-token')
  async registerPushToken(
    @Body() dto: RegisterPushTokenDto,
    @GetIssuer() issuer: Users,
    @Res() res: Response,
  ) {
    const result = await this.authService.registerPushToken(dto, issuer);

    return res.status(result.status).send(result);
  }
}
