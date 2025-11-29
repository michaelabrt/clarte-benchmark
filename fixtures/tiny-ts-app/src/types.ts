export interface PaginationResult<T> {
  items: T[];
  page: number;
  totalPages: number;
  totalItems: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

export interface DateFormatOptions {
  locale?: string;
  includeTime?: boolean;
  relative?: boolean;
}
