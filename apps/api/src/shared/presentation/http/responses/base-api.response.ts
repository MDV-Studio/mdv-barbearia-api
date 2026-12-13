export abstract class BaseApiResponse<TData> {
  readonly status: number;
  readonly data: TData | null;

  protected constructor(status: number, data: TData | null) {
    this.status = status;
    this.data = data;
  }
}
