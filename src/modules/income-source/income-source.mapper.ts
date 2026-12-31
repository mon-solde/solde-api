import { Injectable } from '@nestjs/common';
import { Mapper } from '@libs/ddd';
import { IncomeSourceEntity } from './domain/income-source.entity';
import { IncomeSourceModel } from './database/income-source.repository';
import { IncomeSourceResponseDto } from './dtos/income-source.response.dto';

@Injectable()
export class IncomeSourceMapper
  implements
    Mapper<IncomeSourceEntity, IncomeSourceModel, IncomeSourceResponseDto>
{
  toPersistence(): IncomeSourceModel {
    // Never actually called: IncomeSourceRepository.insert() is
    // overridden, since creating a source also has to create its first
    // IncomeSourceHistory row in the same write — a shape this flat
    // mapper can't express. See IncomeSourceRepository.insert().
    throw new Error(
      'IncomeSourceMapper.toPersistence is not supported — income sources are created via IncomeSourceRepository.insert() directly.',
    );
  }

  toDomain(record: IncomeSourceModel): IncomeSourceEntity {
    const version = record.history[0];
    return new IncomeSourceEntity({
      id: record.id,
      createdAt: new Date(record.createdAt),
      updatedAt: new Date(record.updatedAt),
      props: {
        userId: record.userId,
        name: version.name,
        amount: version.amount,
        expectedDay: version.expectedDay ?? undefined,
        isActive: version.isActive,
        appliesToCreationMonth: version.appliesToCreationMonth,
        currentVersionId: version.id,
      },
    });
  }

  toResponse(entity: IncomeSourceEntity): IncomeSourceResponseDto {
    const props = entity.getProps();
    const dto = new IncomeSourceResponseDto(entity);
    dto.name = props.name;
    dto.amount = props.amount;
    dto.expectedDay = props.expectedDay;
    dto.isActive = entity.isActive;
    return dto;
  }
}
