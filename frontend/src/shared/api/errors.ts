import type {ApiErrorBody, ApiErrorDetailItem} from '@/src/shared/types/api';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details: ApiErrorDetailItem[] | null;
  public readonly requestId?: string;
  public readonly fieldErrors: Record<string, string>;

  constructor(
    status: number,
    message: string,
    code = 'API_ERROR',
    details: ApiErrorDetailItem[] | null = null,
    requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
    this.fieldErrors = {};
    if (Array.isArray(details)) {
      for (const item of details) {
        if (item.field && item.message) {
          this.fieldErrors[item.field] = item.message;
        }
      }
    }
  }

  static fromResponse(
    status: number,
    payload: Partial<ApiErrorBody> | null | undefined,
    fallbackMessage: string,
  ): ApiError {
    const errObj = payload?.error;
    return new ApiError(
      status,
      errObj?.message || fallbackMessage,
      errObj?.code || 'API_ERROR',
      errObj?.details ?? null,
      payload?.request_id,
    );
  }
}
