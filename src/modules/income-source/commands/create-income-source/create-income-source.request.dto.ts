import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class CreateIncomeSourceRequestDto {
  @ApiProperty({ example: 'Salary' })
  @IsString()
  readonly name: string;

  @ApiProperty({ example: 150000, description: 'Amount in cents' })
  @IsInt()
  @Min(1)
  readonly amount: number;

  @ApiProperty({
    example: 15,
    required: false,
    description: 'Day of month (1-31), omitted when unknown in advance',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(31)
  readonly expectedDay?: number;

  @ApiProperty({
    required: false,
    default: true,
    description: 'false = the source only counts from next month',
  })
  @IsOptional()
  @IsBoolean()
  readonly appliesToCurrentMonth: boolean = true;
}
