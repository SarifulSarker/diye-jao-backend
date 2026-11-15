import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
  Matches,
  MaxLength,
  IsIn,
} from 'class-validator';

export class CreateUserDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  phone: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  password: string;

  @IsOptional()
  roleId?: number;

  @IsString()
  @IsOptional()
  profileImg?: string;
}

export class LoginDto {
  @IsString()
  @IsNotEmpty()
  phone: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  password: string;

  @IsOptional()
  @IsString()
  fcmToken?: string;

  @IsOptional()
  @IsString()
  deviceId?: string;

  @IsOptional()
  @IsString()
  platform?: string;
}
export class VerifySignupOtpDto {
  @IsString()
  @IsNotEmpty()
  phone: string;

  @IsString()
  @IsNotEmpty()
  otp: string;
}

export class SendForgetPasswordOtpDto {
  @IsNotEmpty()
  @Matches(/^01[3-9]\d{8}$/, { message: 'Valid Bangladesh phone number দাও' })
  phone: string;
}

export class VerifyForgetPasswordOtpDto {
  @IsNotEmpty()
  @Matches(/^01[3-9]\d{8}$/, { message: 'Valid phone number দাও' })
  phone: string;

  @IsNotEmpty()
  otp: string;
}

export class ResetPasswordDto {
  @IsNotEmpty()
  @Matches(/^01[3-9]\d{8}$/, { message: 'Valid phone number দাও' })
  phone: string;

  @IsNotEmpty()
  otp: string;

  @IsNotEmpty()
  @MinLength(6, { message: 'Password কমপক্ষে ৬ character হতে হবে' })
  newPassword: string;
}
export class RegisterPushTokenDto {
  @IsString()
  @IsNotEmpty()
  fcmToken: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  deviceId: string;

  @IsString()
  @IsIn(['Web'])
  platform: string = 'Web';
}
