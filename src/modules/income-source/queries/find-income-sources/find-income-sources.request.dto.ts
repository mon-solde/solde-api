import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';
import { PaginatedQueryRequestDto } from '@libs/api/paginated-query.request.dto';

export class FindIncomeSourcesRequestDto extends PaginatedQueryRequestDto {
  @ApiProperty({ required: false, enum: ['ACTIVE', 'INACTIVE'] })
  @IsOptional()
  @IsIn(['ACTIVE', 'INACTIVE'])
  readonly status?: 'ACTIVE' | 'INACTIVE';

  @ApiProperty({
    required: false,
    description: 'Free-text search on the source name',
  })
  @IsOptional()
  @IsString()
  readonly search?: string;

  @ApiProperty({
    required: false,
    enum: ['name', 'amount', 'expectedDay'],
    default: 'name',
  })
  @IsOptional()
  @IsIn(['name', 'amount', 'expectedDay'])
  readonly sortBy: 'name' | 'amount' | 'expectedDay' = 'name';

  @ApiProperty({ enum: ['asc', 'desc'], default: 'asc', required: false })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  readonly sortOrder: 'asc' | 'desc' = 'asc';
}
