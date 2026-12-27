import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';
import { PaginatedQueryRequestDto } from '@libs/api/paginated-query.request.dto';

export class FindTasksRequestDto extends PaginatedQueryRequestDto {
  @ApiProperty({
    required: false,
    description: 'Only this vehicle. Without it, sold vehicles are left out.',
  })
  @IsOptional()
  @IsString()
  readonly vehicleId?: string;

  @ApiProperty({ required: false, enum: ['TODO', 'DONE'] })
  @IsOptional()
  @IsIn(['TODO', 'DONE'])
  readonly status?: 'TODO' | 'DONE';

  @ApiProperty({ required: false, description: 'Free-text search on label' })
  @IsOptional()
  @IsString()
  readonly search?: string;

  @ApiProperty({
    required: false,
    enum: ['label', 'vehicleName', 'createdAt'],
    description: 'Column to sort by (defaults to createdAt)',
  })
  @IsOptional()
  @IsIn(['label', 'vehicleName', 'createdAt'])
  readonly sortBy?: 'label' | 'vehicleName' | 'createdAt';

  @ApiProperty({ enum: ['asc', 'desc'], default: 'desc', required: false })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  readonly sortOrder: 'asc' | 'desc' = 'desc';
}
