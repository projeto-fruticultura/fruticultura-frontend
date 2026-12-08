// Regras de exibição da previsão de preço da goiaba (sem dependências, testável com node:test).

export type TendenciaPreco = 'ALTA' | 'QUEDA' | 'ESTAVEL'

// Considera estável o que arredonda para 0,00%: evita mostrar "alta" por ruído de casas decimais.
export function tendenciaPreco(variacaoPct: number): TendenciaPreco {
  if (!Number.isFinite(variacaoPct) || Math.abs(variacaoPct) < 0.005) return 'ESTAVEL'
  return variacaoPct > 0 ? 'ALTA' : 'QUEDA'
}

// Texto da variação sem depender da cor: o sentido vai por extenso.
export function descreverVariacao(variacaoPct: number) {
  const tendencia = tendenciaPreco(variacaoPct)
  if (tendencia === 'ESTAVEL') return 'Estável (0%)'
  const valor = Math.abs(variacaoPct).toLocaleString('pt-BR', { maximumFractionDigits: 2 })
  return tendencia === 'ALTA' ? `Alta de ${valor}%` : `Queda de ${valor}%`
}

const NOMES_ALGORITMOS: Record<string, string> = {
  Regressao_Linear: 'Regressão linear',
  Random_Forest: 'Random Forest',
  LightGBM: 'LightGBM',
}

export function nomeAlgoritmo(algoritmo: string) {
  return NOMES_ALGORITMOS[algoritmo] ?? algoritmo.replace(/_/g, ' ')
}
