import { IsBoolean, IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateDeliveryChargeDto {
  @IsString()
  @IsNotEmpty()
  areaName: string;

  @IsNumber()
  @IsNotEmpty()
  charge: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateDeliveryChargeDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  areaName?: string;

  @IsOptional()
  @IsNumber()
  charge?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}