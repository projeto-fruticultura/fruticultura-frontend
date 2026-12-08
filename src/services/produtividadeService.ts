import { apiRequest } from '@/services/api'
import type { PrevisaoProdutividadeResposta } from '@/types/api'

export const produtividadeService = {
  // Exige login. 400 se faltar parâmetro ou o ano não for AAAA; 404 se não houver previsão para a combinação.
  // O município vai com a UF, como no backend: "Petrolina (PE)".
  previsao(municipio: string, produto: string, ano: number) {
    const consulta = new URLSearchParams({ municipio, produto, ano: String(ano) })
    return apiRequest<PrevisaoProdutividadeResposta>(`/produtividade/previsoes?${consulta.toString()}`)
  },
}
