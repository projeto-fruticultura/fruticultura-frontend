// Regras de exibição da previsão de produtividade (sem dependências, testável com node:test).

export const ANO_PREVISAO_PRODUTIVIDADE = 2026

// Valores exatamente como o backend espera em ?municipio= (o nome inclui a UF).
export const MUNICIPIOS_PREVISAO = [
  'Casa Nova (BA)',
  'Curaçá (BA)',
  'Juazeiro (BA)',
  'Lagoa Grande (PE)',
  'Petrolina (PE)',
  'Santa Maria da Boa Vista (PE)',
] as const

export const FRUTAS_PREVISAO = ['Goiaba', 'Manga', 'Uva'] as const

export const MUNICIPIO_PADRAO = 'Petrolina (PE)'
export const FRUTA_PADRAO = 'Manga'

export const SEM_PREVISAO = 'Sem previsão para essa combinação.'
export const PREVISAO_INDISPONIVEL = 'Previsão de produtividade indisponível no momento. Tente novamente mais tarde.'

const DESCRICOES_METODO: Record<string, string> = {
  persistencia: 'Persistência: repete o último valor observado',
}

// Aceita "Persistencia" ou "Persistência", em qualquer caixa. Método desconhecido aparece como veio.
export function descreverMetodo(metodo: string) {
  const chave = metodo.trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[̀-ͯ]/g, '')
  return DESCRICOES_METODO[chave] ?? metodo.replace(/_/g, ' ')
}

// 25 -> "25 t/ha"; 52.202 -> "52,2 t/ha".
export function formatarProdutividade(valorTHa: number) {
  return `${valorTHa.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 1 })} t/ha`
}

const semAcento = (texto: string) =>
  texto.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[̀-ͯ]/g, '')

// O front já diz que é estimativa experimental: do aviso do backend fica só o que ele acrescenta
// (ex.: "Estimativa experimental. A procedência ... dependem de auditoria." -> "A procedência ...").
// Só remove a primeira frase se ela for exatamente "Estimativa experimental": não corta frase no meio.
export function complementoAviso(aviso: string | null | undefined) {
  const texto = aviso?.trim() ?? ''
  const fimPrimeiraFrase = texto.search(/[.!]/)
  const primeira = fimPrimeiraFrase === -1 ? texto : texto.slice(0, fimPrimeiraFrase)
  if (semAcento(primeira.trim()) !== 'estimativa experimental') return texto
  return fimPrimeiraFrase === -1 ? '' : texto.slice(fimPrimeiraFrase + 1).trim()
}

interface RespostaParcial {
  municipio?: unknown
  produto?: unknown
  anoPrevisao?: unknown
  produtividadePrevistaTHa?: unknown
  metodo?: unknown
}

// Resposta incompleta é tratada como indisponível, para não exibir "NaN" ou campos vazios.
export function previsaoProdutividadeValida(dados: RespostaParcial | null | undefined) {
  return Boolean(
    dados &&
      typeof dados.municipio === 'string' &&
      typeof dados.produto === 'string' &&
      typeof dados.metodo === 'string' &&
      Number.isInteger(dados.anoPrevisao) &&
      typeof dados.produtividadePrevistaTHa === 'number' &&
      Number.isFinite(dados.produtividadePrevistaTHa) &&
      dados.produtividadePrevistaTHa >= 0,
  )
}

// Mensagem de erro por status HTTP. 404 é "sem previsão", não falha do sistema.
export function mensagemErroProdutividade(status: number | undefined, mensagemApi?: string) {
  if (status === 404) return SEM_PREVISAO
  if (status === 503 || status === undefined) return PREVISAO_INDISPONIVEL
  return mensagemApi || PREVISAO_INDISPONIVEL
}
