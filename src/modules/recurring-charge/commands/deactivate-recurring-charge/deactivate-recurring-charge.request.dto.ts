import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class DeactivateRecurringChargeRequestDto {
  @ApiProperty({
    required: false,
    default: false,
    description: 'true = the charge already stops counting this month',
  })
  @IsOptional()
  @IsBoolean()
  readonly appliesToCurrentMonth: boolean = false;
}
