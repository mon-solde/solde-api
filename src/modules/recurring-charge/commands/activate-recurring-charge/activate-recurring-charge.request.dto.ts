import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class ActivateRecurringChargeRequestDto {
  @ApiProperty({
    required: false,
    default: true,
    description: 'false = the charge counts again from next month only',
  })
  @IsOptional()
  @IsBoolean()
  readonly appliesToCurrentMonth: boolean = true;
}
