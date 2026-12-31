import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class DeactivateIncomeSourceRequestDto {
  @ApiProperty({
    required: false,
    default: false,
    description: 'true = the source already stops counting this month',
  })
  @IsOptional()
  @IsBoolean()
  readonly appliesToCurrentMonth: boolean = false;
}
