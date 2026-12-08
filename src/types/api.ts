export type PerfilUsuario = 'PRODUTOR' | 'TECNICO' | 'ADMIN'
export type StatusRegistro = 'ATIVO' | 'INATIVO'

export interface Usuario {
  id: number
  nome: string
  email: string
  perfil: PerfilUsuario
  status: StatusRegistro
}

export interface UsuarioPayload {
  nome: string
  email: string
  senha: string
  perfil: PerfilUsuario
}

export interface LoginResponse {
  token: string
  usuario: Usuario
}

export interface ApiErrorBody {
  erro?: string
  campos?: Record<string, string>
}

export interface PropriedadeResumo {
  coordenadasEstimadasUf?: boolean | null
  id: number
  nome: string
  cidade: string
  uf: string
  totalLotes: number
  totalSensores: number
}

export interface PropriedadeVinculada {
  id: number
  nome: string
  cidade: string
  uf: string
  status: StatusRegistro
}

export interface PropriedadeDetalhe extends PropriedadeResumo {
  area: number
  latitude: number
  longitude: number
  status: StatusRegistro
  usuarioId: number
  criadoEm: string
  atualizadoEm: string
}

export interface PropriedadePayload {
  nome: string
  area: number
  cidade: string
  uf: string
  latitude?: number
  longitude?: number
}

export interface Cultura {
  id: number
  nome: string
  variedade: string | null
  descricao: string | null
  temperaturaMin: number
  temperaturaMax: number
  umidadeMin: number
  umidadeMax: number
}

export interface CulturaPayload {
  nome: string
  variedade: string | null
  descricao: string | null
  temperaturaMin: number
  temperaturaMax: number
  umidadeMin: number
  umidadeMax: number
}

export interface CulturaResumo {
  id: number
  nome: string
  variedade: string | null
}

export interface Lote {
  id: number
  identificacao: string
  area: number
  dataPlantacao: string
  colheitaEstimada: string | null
  situacao: string
  status: StatusRegistro
  latitude: number | null
  longitude: number | null
  propriedadeId: number
  culturaId: number
  cultura: CulturaResumo
  totalSensores: number
}

// Campos que podem ser editados (PUT parcial). A propriedade de um lote nunca muda.
export interface LoteCampos {
  identificacao: string
  area: number
  dataPlantacao: string
  colheitaEstimada: string | null
  situacao: string
  culturaId: number
}

export interface LotePayload extends LoteCampos {
  propriedadeId: number
}

export interface Sensor {
  id: number
  codigo: string
  tipo: string
  localizacao: string | null
  dataInstalacao: string
  status: StatusRegistro
  loteId: number
  lote: { id: number; identificacao: string }
}

export interface SensorPayload {
  codigo: string
  tipo: string
  localizacao: string | null
  dataInstalacao: string
  loteId: number
}

export interface Paginacao {
  pagina: number
  limite: number
  total: number
  totalPaginas: number
}

export interface Leitura {
  id: number
  sensorId: number
  temperatura: number
  umidade: number
  dataHoraLeitura: string
}

export interface LeiturasResposta {
  dados: Leitura[]
  paginacao: Paginacao
}

export interface LeiturasFiltros {
  sensorId?: number
  loteId?: number
  propriedadeId?: number
  culturaId?: number
  // periodo OU de/ate, nunca os dois (o backend responde 400). Datas AAAA-MM-DD, dias UTC, inclusivos.
  periodo?: '24h' | '7d' | '30d'
  de?: string
  ate?: string
  pagina?: number
  limite?: number
}

export type TipoAlerta = 'TEMPERATURA_ALTA' | 'TEMPERATURA_BAIXA' | 'UMIDADE_ALTA' | 'UMIDADE_BAIXA'

export interface Alerta {
  tipo: TipoAlerta
  valor: number
  limite: number
  dataHoraLeitura: string
  leituraDesatualizada: boolean
  sensorId: number
  sensorCodigo: string
  loteId: number
  loteIdentificacao: string
  propriedadeId: number
  culturaNome: string
}

export interface AlertasResposta {
  total: number
  alertas: Alerta[]
}

export type ProdutoMercado = 'UVA' | 'MANGA' | 'BANANA' | 'GOIABA' | 'MELAO'

export interface PrecoRegistro {
  municipio: string
  uf: string
  ceasa: string
  produto: string
  variedade: string | null
  unidade: string
  data: string
  preco: number
}

export interface PrecoResposta {
  fonte: string
  origem: string
  consultadoEn: string
  filtros: { produto: string; uf: string; ceasa: string | null }
  precoAtual: PrecoRegistro | null
  historico: PrecoRegistro[]
  desatualizado?: boolean
}

// GET /mercado/previsao-preco: métricas do modelo de preço da goiaba (experimental).
export interface PrevisaoPrecoMetrica {
  algoritmo: string
  maeRKg: number
  rmseRKg: number
  mapePct: number
  r2: number
}

export interface PrevisaoPrecoResposta {
  modelo: string
  algoritmoVencedor: string
  totalSemanas: number
  divisaoTemporal: { treino: string; teste: string }
  metricasVencedor: PrevisaoPrecoMetrica
  comparativoAlgoritmos: PrevisaoPrecoMetrica[]
  previsaoProximaSemana: {
    dataUltimaCotacao: string
    precoAtualRKg: number
    precoPrevistoRKg: number
    variacaoPrevistaPct: number
  }
  status: 'EXPERIMENTAL'
  unidade?: string
  aviso?: string
}

// GET /produtividade/previsoes: previsão municipal de produtividade (experimental, não é por lote).
export interface PrevisaoProdutividadeResposta {
  municipio: string
  produto: string
  anoPrevisao: number
  produtividadePrevistaTHa: number
  metodo: string
  status: 'EXPERIMENTAL'
  unidade: 't/ha'
  aviso?: string
}
