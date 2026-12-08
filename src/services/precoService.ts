import { apiRequest } from '@/services/api'
import type { PrecoResposta, PrevisaoPrecoResposta, ProdutoMercado } from '@/types/api'

export const precoService = {
  // 400 se o produto nao for um dos 5; 503 se a CONAB estiver fora do ar e sem cache.
  consultar(produto: ProdutoMercado, uf: string, limite = 5) {
    const consulta = new URLSearchParams({ produto, uf, limite: String(limite) })
    return apiRequest<PrecoResposta>(`/precos?${consulta.toString()}`)
  },

  // Exige login. 503 quando o arquivo de métricas do modelo não está disponível no servidor.
  previsaoGoiaba() {
    return apiRequest<PrevisaoPrecoResposta>('/mercado/previsao-preco')
  },
}
