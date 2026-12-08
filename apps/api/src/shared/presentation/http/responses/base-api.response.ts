/**
 * Classe base abstrata para todos os objetos de resposta HTTP da API.
 * Garante contrato consistente (`status` e `data`) para respostas de sucesso e erro.
 */
export abstract class BaseApiResponse<TData> {
  readonly status: number;
  readonly data: TData | null;

  protected constructor(status: number, data: TData | null) {
    this.status = status;
    this.data = data;
  }
}
