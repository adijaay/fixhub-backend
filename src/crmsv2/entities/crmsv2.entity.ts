import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class Crmsv2Entity {
  @Expose()
  id: string;

  @Expose()
  requestNumber: string;

  @Expose()
  title: string;

  @Expose()
  description: string;

  @Expose()
  type: string;

  @Expose()
  priority: string;

  @Expose()
  status: string;

  @Expose()
  environment: string;

  @Expose()
  riskLevel: string;

  @Expose()
  rollbackPlan: string;

  @Expose()
  startDatetime: Date;

  @Expose()
  endDatetime: Date;

  @Expose()
  deadline: Date;

  @Expose()
  justification: string;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  @Exclude()
  deletedAt?: Date;

  constructor(partial: Partial<Crmsv2Entity>) {
    Object.assign(this, partial);
  }
}
