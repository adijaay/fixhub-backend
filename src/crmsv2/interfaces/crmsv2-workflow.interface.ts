export interface IStatusTransition {
  from: string;
  to: string;
}

export interface IRequestNumberFormat {
  prefix: string;
  year: string;
  month: string;
  sequence: string;
}

export interface IPaginatedResult<T> {
  total_items: number;
  total_pages: number;
  current_page: number;
  per_page: number;
  data: T[];
}
