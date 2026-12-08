// Filtros da aba "Acompanhamento da produção" do Dashboard (sem dependências, testável com node:test).
// Monta os parâmetros de GET /leituras e GET /alertas a partir do que está nos campos da tela.

export type PeriodoFiltro = 'todo' | '24h' | '7d' | '30d' | 'personalizado'

export const OPCOES_PERIODO: { valor: PeriodoFiltro; texto: string }[] = [
  { valor: 'todo', texto: 'Todo o período' },
  { valor: '24h', texto: 'Últimas 24 horas' },
  { valor: '7d', texto: 'Últimos 7 dias' },
  { valor: '30d', texto: 'Últimos 30 dias' },
  { valor: 'personalizado', texto: 'Personalizado' },
]

// Valores como vêm dos campos: id em texto ('' = todos) e datas AAAA-MM-DD do <input type="date">.
export interface CamposFiltroProducao {
  propriedadeId: string
  loteId: string
  sensorId: string
  culturaId: string
  periodo: PeriodoFiltro
  de: string
  ate: string
}

export interface FiltrosLeituraProducao {
  propriedadeId?: number
  loteId?: number
  sensorId?: number
  culturaId?: number
  periodo?: '24h' | '7d' | '30d'
  de?: string
  ate?: string
}

// Alertas mostram a situação atual: sem período. O sensor é filtrado na tela, não na API.
export interface FiltrosAlertaProducao {
  propriedadeId?: number
  loteId?: number
  culturaId?: number
}

export interface ErrosPeriodo {
  de?: string
  ate?: string
}

export type ResultadoFiltros =
  | { ok: true; leituras: FiltrosLeituraProducao; alertas: FiltrosAlertaProducao }
  | { ok: false; erros: ErrosPeriodo }

export const MENSAGENS_PERIODO = {
  vazio: 'Informe a data De, a data Até ou as duas.',
  invalida: 'Data inválida. Use o formato dia/mês/ano.',
  ordem: 'A data De não pode ser depois da data Até.',
} as const

function lerId(valor: string) {
  if (!/^\d+$/.test(valor)) return undefined
  const numero = Number(valor)
  return Number.isSafeInteger(numero) && numero >= 1 ? numero : undefined
}

// AAAA-MM-DD de um dia que existe (recusa 2026-02-30).
export function dataValida(valor: string) {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor)
  if (!partes) return false
  const [ano, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])]
  const data = new Date(Date.UTC(ano, mes - 1, dia))
  return data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia
}

// Só para "Personalizado". Datas AAAA-MM-DD comparam certo como texto.
export function validarPeriodo(de: string, ate: string): ErrosPeriodo {
  const erros: ErrosPeriodo = {}
  if (!de && !ate) return { de: MENSAGENS_PERIODO.vazio }
  if (de && !dataValida(de)) erros.de = MENSAGENS_PERIODO.invalida
  if (ate && !dataValida(ate)) erros.ate = MENSAGENS_PERIODO.invalida
  if (!erros.de && !erros.ate && de && ate && de > ate) erros.de = MENSAGENS_PERIODO.ordem
  return erros
}

// Envia periodo OU de/ate, nunca os dois. "Todo o período" não envia nada.
export function montarFiltrosProducao(campos: CamposFiltroProducao): ResultadoFiltros {
  const propriedadeId = lerId(campos.propriedadeId)
  const loteId = lerId(campos.loteId)
  const sensorId = lerId(campos.sensorId)
  const culturaId = lerId(campos.culturaId)

  const leituras: FiltrosLeituraProducao = { propriedadeId, loteId, sensorId, culturaId }

  if (campos.periodo === '24h' || campos.periodo === '7d' || campos.periodo === '30d') {
    leituras.periodo = campos.periodo
  } else if (campos.periodo === 'personalizado') {
    const erros = validarPeriodo(campos.de, campos.ate)
    if (erros.de || erros.ate) return { ok: false, erros }
    if (campos.de) leituras.de = campos.de
    if (campos.ate) leituras.ate = campos.ate
  }

  return { ok: true, leituras, alertas: { propriedadeId, loteId, culturaId } }
}

// Lotes que aparecem no filtro: os da propriedade e/ou cultura escolhidas ('' = todas).
export function filtrarLotes<T extends { propriedadeId: number; culturaId: number }>(
  lotes: T[],
  propriedadeId: string,
  culturaId: string,
) {
  return lotes.filter(
    (lote) =>
      (!propriedadeId || String(lote.propriedadeId) === propriedadeId) &&
      (!culturaId || String(lote.culturaId) === culturaId),
  )
}

// Sensores que aparecem no filtro: os do lote escolhido ou, sem lote, os dos lotes visíveis.
export function filtrarSensores<S extends { loteId: number }>(
  sensores: S[],
  lotesVisiveis: { id: number }[],
  loteId: string,
  restringePorLote: boolean,
) {
  if (loteId) return sensores.filter((sensor) => String(sensor.loteId) === loteId)
  if (!restringePorLote) return sensores
  const ids = new Set(lotesVisiveis.map((lote) => lote.id))
  return sensores.filter((sensor) => ids.has(sensor.loteId))
}
