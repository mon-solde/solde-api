import { ApiProperty } from '@nestjs/swagger';
import { PaginatedResponseDto } from '@src/libs/api/paginated.response.base';
import { IncomeSourceResponseDto } from './income-source.response.dto';

export class IncomeSourcePaginatedResponseDto extends PaginatedResponseDto<IncomeSourceResponseDto> {
  @ApiProperty({ type: IncomeSourceResponseDto, isArray: true })
  readonly data: readonly IncomeSourceResponseDto[];
}
