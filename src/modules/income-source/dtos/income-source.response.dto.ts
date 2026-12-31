import { ApiProperty } from '@nestjs/swagger';
import { ResponseBase } from '@libs/api/response.base';

export class IncomeSourceResponseDto extends ResponseBase {
  @ApiProperty() name: string;
  @ApiProperty({ description: 'Amount in cents' }) amount: number;
  @ApiProperty({ required: false }) expectedDay?: number;
  @ApiProperty() isActive: boolean;
}
