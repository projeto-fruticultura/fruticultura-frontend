import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Activity,
  AlertTriangle,
  Cpu,
  LayoutDashboard,
  Layers3,
  MapPinned,
  RefreshCw,
  SlidersHorizontal,
  Thermometer,
  Droplets,
  TrendingUp,
} from 'lucide-react'
import { MetricCard } from '@/components/app/dashboard/MetricCard'
import { AppShell } from '@/components/app/AppShell'
import { AlertasPainel, type EstadoAlertas } from '@/components/app/dashboard/AlertasPainel'
import { LeiturasTabela, type LinhaLeitura } from '@/components/app/dashboard/LeiturasTabela'
import { PrecosMercado } from '@/components/app/dashboard/PrecosMercado'
import { PrevisaoProdutividade } from '@/components/app/dashboard/PrevisaoProdutividade'
import { FeedbackMessage } from '@/components/ui/FeedbackMessage'
import { useAuth } from '@/context/AuthContext'
import { ApiError } from '@/services/api'
import { alertaService } from '@/services/alertaService'
import { culturaService } from '@/services/culturaService'
import { leituraService } from '@/services/leituraService'
import { loteService } from '@/services/loteService'
import { propriedadeService } from '@/services/propriedadeService'
import { sensorService } from '@/services/sensorService'
import { dashboardService, type DashboardResumo, type DashboardMedias } from '@/services/dashboardService'
import {
  OPCOES_PERIODO,
  filtrarLotes,
  filtrarSensores,
  montarFiltrosProducao,
  type ErrosPeriodo,
  type FiltrosLeituraProducao,
  type PeriodoFiltro,
} from '@/lib/filtrosProducao'
import type { Cultura, Leitura, Lote, Paginacao, PropriedadeResumo, Sensor } from '@/types/api'

type DashboardTab = 'overview' | 'production'

interface Catalogo {
  propriedades: PropriedadeResumo[]
  lotes: Lote[]
  sensores: Sensor[]
}

// Ids, cultura e período (periodo OU de/ate), já validados por montarFiltrosProducao.
type FiltrosAplicados = FiltrosLeituraProducao

interface EstadoLeituras {
  carregando: boolean
  erro: string
  linhas: LinhaLeitura[]
  paginacao?: Paginacao
}

const UMA_HORA_MS = 60 * 60 * 1000
const LEITURAS_POR_PAGINA = 15

function montarLinhas(leituras: Leitura[], catalogo: Catalogo, agora: number): LinhaLeitura[] {
  return leituras.map((leitura) => {
    const sensor = catalogo.sensores.find((item) => item.id === leitura.sensorId)
    const lote = sensor ? catalogo.lotes.find((item) => item.id === sensor.loteId) : undefined
    const propriedade = lote ? catalogo.propriedades.find((item) => item.id === lote.propriedadeId) : undefined

    return {
      id: leitura.id,
      propriedade: propriedade?.nome ?? '—',
      lote: sensor?.lote.identificacao ?? '—',
      sensor: sensor?.codigo ?? `Sensor #${leitura.sensorId}`,
      temperatura: leitura.temperatura,
      umidade: leitura.umidade,
      dataHoraLeitura: leitura.dataHoraLeitura,
      desatualizada: agora - Date.parse(leitura.dataHoraLeitura) > UMA_HORA_MS,
    }
  })
}

async function buscarAlertas(filtros: FiltrosAplicados = {}): Promise<EstadoAlertas> {
  try {
    // Sem período: os alertas mostram a situação atual.
    const resposta = await alertaService.listar({
      propriedadeId: filtros.propriedadeId,
      loteId: filtros.loteId,
      culturaId: filtros.culturaId,
    })
    const alertas = filtros.sensorId
      ? resposta.alertas.filter((alerta) => alerta.sensorId === filtros.sensorId)
      : resposta.alertas
    return { status: 'ok', total: filtros.sensorId ? alertas.length : resposta.total, alertas }
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return { status: 'indisponivel' }
    return {
      status: 'erro',
      mensagem: error instanceof ApiError ? error.message : 'Não foi possível carregar os alertas.',
    }
  }
}

export default function Dashboard() {
  const { usuario } = useAuth()
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview')
  const [propriedades, setPropriedades] = useState<PropriedadeResumo[]>([])
  const [lotes, setLotes] = useState<Lote[]>([])
  const [sensores, setSensores] = useState<Sensor[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  
  // Estados integrados do dashboard
  const [resumoGeral, setResumoGeral] = useState<DashboardResumo | null>(null)
  const [mediasGerais, setMediasGerais] = useState<DashboardMedias | null>(null)
  const [alertasGerais, setAlertasGerais] = useState<EstadoAlertas>({ status: 'carregando' })
  const [recentes, setRecentes] = useState<EstadoLeituras>({ carregando: true, erro: '', linhas: [] })

  const [propriedadeFiltro, setPropriedadeFiltro] = useState('')
  const [loteFiltro, setLoteFiltro] = useState('')
  const [sensorFiltro, setSensorFiltro] = useState('')
  const [culturas, setCulturas] = useState<Cultura[]>([])
  const [culturasErro, setCulturasErro] = useState(false)
  const [culturaFiltro, setCulturaFiltro] = useState('')
  const [periodoFiltro, setPeriodoFiltro] = useState<PeriodoFiltro>('todo')
  const [deFiltro, setDeFiltro] = useState('')
  const [ateFiltro, setAteFiltro] = useState('')
  const [errosPeriodo, setErrosPeriodo] = useState<ErrosPeriodo>({})
  const [producaoIniciada, setProducaoIniciada] = useState(false)
  const [aplicados, setAplicados] = useState<FiltrosAplicados>({})
  const [producao, setProducao] = useState<EstadoLeituras>({ carregando: false, erro: '', linhas: [] })
  const [alertasProducao, setAlertasProducao] = useState<EstadoAlertas>({ status: 'carregando' })

  const catalogo = useRef<Catalogo>({ propriedades: [], lotes: [], sensores: [] })

  async function carregarRecentes() {
    setRecentes((atual) => ({ ...atual, carregando: true, erro: '' }))
    try {
      const resposta = await leituraService.listar({ limite: 10 })
      setRecentes({ carregando: false, erro: '', linhas: montarLinhas(resposta.dados, catalogo.current, Date.now()) })
    } catch (error) {
      setRecentes({
        carregando: false,
        erro: error instanceof ApiError ? error.message : 'Não foi possível carregar as leituras.',
        linhas: [],
      })
    }
  }

  async function carregarDashboard() {
    setCarregando(true)
    setErro('')
    setAlertasGerais({ status: 'carregando' })

    const pedidoAlertas = buscarAlertas()
    const pedidoResumo = dashboardService.resumo()
    const pedidoMedias = dashboardService.medias({ agrupar: 'hora' })

    try {
      const [listaPropriedades, listaLotes, listaSensores, dadosResumo, dadosMedias] = await Promise.all([
        propriedadeService.listar(),
        loteService.listar(),
        sensorService.listar(),
        pedidoResumo,
        pedidoMedias,
      ])
      catalogo.current = { propriedades: listaPropriedades, lotes: listaLotes, sensores: listaSensores }
      setPropriedades(listaPropriedades)
      setLotes(listaLotes)
      setSensores(listaSensores)
      setResumoGeral(dadosResumo)
      setMediasGerais(dadosMedias)
    } catch (error) {
      setErro(error instanceof ApiError ? error.message : 'Não foi possível carregar os dados do dashboard.')
    } finally {
      setCarregando(false)
    }

    setAlertasGerais(await pedidoAlertas)
    await carregarRecentes()
  }

  useEffect(() => {
    void carregarDashboard()
  }, [])

  async function carregarProducao(filtros: FiltrosAplicados, pagina: number) {
    setProducao((atual) => ({ ...atual, carregando: true, erro: '' }))
    setAlertasProducao({ status: 'carregando' })

    const pedidoAlertas = buscarAlertas(filtros)

    try {
      const resposta = await leituraService.listar({ ...filtros, pagina, limite: LEITURAS_POR_PAGINA })
      setProducao({
        carregando: false,
        erro: '',
        linhas: montarLinhas(resposta.dados, catalogo.current, Date.now()),
        paginacao: resposta.paginacao,
      })
    } catch (error) {
      setProducao({
        carregando: false,
        erro: error instanceof ApiError ? error.message : 'Não foi possível carregar as leituras.',
        linhas: [],
      })
    }

    setAlertasProducao(await pedidoAlertas)
  }

  // Culturas só são usadas nesta aba. Se falharem, o filtro fica indisponível e o resto da aba segue normal.
  async function carregarCulturas() {
    try {
      setCulturas(await culturaService.listar())
      setCulturasErro(false)
    } catch {
      setCulturasErro(true)
    }
  }

  function abrirAba(aba: DashboardTab) {
    setActiveTab(aba)
    if (aba === 'production' && !producaoIniciada) {
      setProducaoIniciada(true)
      void carregarCulturas()
      void carregarProducao(aplicados, 1)
    }
  }

  function aplicarFiltros() {
    const resultado = montarFiltrosProducao({
      propriedadeId: propriedadeFiltro,
      loteId: loteFiltro,
      sensorId: sensorFiltro,
      culturaId: culturaFiltro,
      periodo: periodoFiltro,
      de: deFiltro,
      ate: ateFiltro,
    })
    // Período personalizado inválido: mostra o erro nos campos e não chama a API.
    if (!resultado.ok) {
      setErrosPeriodo(resultado.erros)
      return
    }
    setErrosPeriodo({})
    setAplicados(resultado.leituras)
    void carregarProducao(resultado.leituras, 1)
  }

  function mudarPropriedade(valor: string) {
    setPropriedadeFiltro(valor)
    setLoteFiltro('')
    setSensorFiltro('')
  }

  function mudarCultura(valor: string) {
    setCulturaFiltro(valor)
    setLoteFiltro('')
    setSensorFiltro('')
  }

  function mudarLote(valor: string) {
    setLoteFiltro(valor)
    setSensorFiltro('')
  }

  function mudarPeriodo(valor: string) {
    setPeriodoFiltro(valor as PeriodoFiltro)
    setErrosPeriodo({})
  }

  const lotesDoFiltro = useMemo(
    () => filtrarLotes(lotes, propriedadeFiltro, culturaFiltro),
    [lotes, propriedadeFiltro, culturaFiltro],
  )

  const sensoresDoFiltro = useMemo(
    () => filtrarSensores(sensores, lotesDoFiltro, loteFiltro, Boolean(propriedadeFiltro || culturaFiltro)),
    [sensores, lotesDoFiltro, loteFiltro, propriedadeFiltro, culturaFiltro],
  )

  const totals = useMemo(
    () => ({
      propriedades: propriedades.length,
      lotes: propriedades.reduce((total, propriedade) => total + propriedade.totalLotes, 0),
      sensores: propriedades.reduce((total, propriedade) => total + propriedade.totalSensores, 0),
    }),
    [propriedades],
  )

  const alertasValor = alertasGerais.status === 'ok' ? alertasGerais.total : '—'
  const alertasAjuda =
    alertasGerais.status === 'indisponivel'
      ? 'Alertas indisponíveis'
      : alertasGerais.status === 'erro'
        ? 'Não foi possível carregar os alertas'
        : undefined

  const firstName = usuario?.nome?.trim().split(/\s+/)[0] || 'Produtor'

  return (
    <AppShell section="overview">
      <main className="mx-auto w-full max-w-[1500px] px-4 py-5 sm:px-6 lg:px-8 lg:py-7 xl:px-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div
            className="inline-flex w-full max-w-max rounded-xl border border-[#dbe5df] bg-[#e9f8ef] p-1"
            role="tablist"
            aria-label="Seções do dashboard"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'overview'}
              onClick={() => abrirAba('overview')}
              className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B4D] ${
                activeTab === 'overview'
                  ? 'bg-[#a9edc4] text-[#075c36] shadow-sm'
                  : 'text-[#496058] hover:bg-white/60'
              }`}
            >
              <LayoutDashboard size={16} aria-hidden="true" />
              Visão Geral
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'production'}
              onClick={() => abrirAba('production')}
              className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B4D] ${
                activeTab === 'production'
                  ? 'bg-[#a9edc4] text-[#075c36] shadow-sm'
                  : 'text-[#496058] hover:bg-white/60'
              }`}
            >
              <Activity size={16} aria-hidden="true" />
              Acompanhamento da produção
            </button>
          </div>

          <button
            type="button"
            onClick={() => void carregarDashboard()}
            disabled={carregando}
            className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-xl border border-[#dbe5df] bg-white px-4 text-sm font-semibold text-[#405249] transition hover:bg-[#f3f8f5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B4D] disabled:cursor-not-allowed disabled:opacity-60 sm:self-auto"
          >
            <RefreshCw size={16} className={carregando ? 'animate-spin' : ''} aria-hidden="true" />
            Atualizar
          </button>
        </div>

        {erro ? (
          <div className="mt-4">
            <FeedbackMessage variant="error">{erro}</FeedbackMessage>
          </div>
        ) : null}

        {activeTab === 'overview' ? (
          <section className="mt-5" role="tabpanel" aria-label="Visão geral">
            <div className="rounded-[22px] border border-[#e0e7e2] bg-white px-5 py-5 shadow-sm sm:px-6 lg:px-7">
              <h1 className="text-[clamp(1.55rem,2.6vw,2rem)] font-semibold tracking-[-0.035em] text-[#18251e]">
                Olá, {firstName}
              </h1>
              <p className="mt-1 text-sm text-[#6f7c74]">Acompanhe a situação da sua produção.</p>

              <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <MetricCard
                  label="Propriedades"
                  value={carregando ? '—' : totals.propriedades}
                  icon={MapPinned}
                  accent="bg-[#28d887]"
                />
                <MetricCard
                  label="Lotes"
                  value={carregando ? '—' : totals.lotes}
                  icon={Layers3}
                  accent="bg-[#4aa7e8]"
                />
                <MetricCard
                  label="Sensores Ativos"
                  value={carregando ? '—' : (resumoGeral?.sensoresAtivos ?? totals.sensores)}
                  icon={Cpu}
                  accent="bg-[#9858dd]"
                />
                <MetricCard
                  label="Alertas ativos"
                  value={alertasValor}
                  icon={AlertTriangle}
                  accent="bg-[#f2a23d]"
                  helper={alertasAjuda}
                />
              </div>

              {/* Cards de médias das últimas 24h */}
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <MetricCard
                  label="Temperatura Média (Últimas 24h)"
                  value={carregando ? '—' : resumoGeral?.temperaturaMedia !== null && resumoGeral?.temperaturaMedia !== undefined ? `${resumoGeral.temperaturaMedia}°C` : 'Sem dados'}
                  icon={Thermometer}
                  accent="bg-[#e056fd]"
                />
                <MetricCard
                  label="Umidade Média (Últimas 24h)"
                  value={carregando ? '—' : resumoGeral?.umidadeMedia !== null && resumoGeral?.umidadeMedia !== undefined ? `${resumoGeral.umidadeMedia}%` : 'Sem dados'}
                  icon={Droplets}
                  accent="bg-[#00d2d3]"
                />
              </div>
            </div>

            {/* Nova seção visualizando os dados de Médias por Horário (Mock / API) */}
            <section className="mt-4 rounded-[22px] border border-[#e0e7e2] bg-white p-5 shadow-sm sm:p-6" aria-labelledby="medias-chart-title">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 id="medias-chart-title" className="text-base font-semibold text-[#1d2b23]">Evolução Horária (Últimas 24h)</h2>
                  <p className="mt-1 text-xs text-[#7a8780]">Médias de temperatura e umidade agrupadas por hora</p>
                </div>
                <TrendingUp size={18} className="text-[#168150]" aria-hidden="true" />
              </div>

              <div className="mt-4 overflow-x-auto">
                {carregando ? (
                  <div className="grid min-h-32 place-items-center text-sm text-[#6f7c74]">Carregando evoluções...</div>
                ) : mediasGerais?.dados && mediasGerais.dados.length > 0 ? (
                  <div className="flex gap-3 pb-2">
                    {mediasGerais.dados.map((item, idx) => {
                      const horaFormatada = new Date(item.periodo).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      return (
                        <div key={idx} className="flex min-w-[110px] flex-col rounded-xl border border-[#e6ece8] bg-[#fbfcfb] p-3 text-center">
                          <span className="text-xs font-semibold text-[#5f6d65]">{horaFormatada}</span>
                          <div className="mt-2 flex items-center justify-center gap-1 text-xs font-medium text-[#e056fd]">
                            <Thermometer size={14} />
                            <span>{item.temperaturaMedia}°C</span>
                          </div>
                          <div className="mt-1 flex items-center justify-center gap-1 text-xs font-medium text-[#00d2d3]">
                            <Droplets size={14} />
                            <span>{item.umidadeMedia}%</span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <div className="grid min-h-32 place-items-center text-sm text-[#6f7c74]">Nenhum dado de média disponível.</div>
                )}
              </div>
            </section>

            <div className="mt-4">
              <AlertasPainel estado={alertasGerais} />
            </div>

            <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(300px,0.78fr)_minmax(0,1.42fr)]">
              <section className="rounded-[22px] border border-[#e0e7e2] bg-white p-5 shadow-sm sm:p-6" aria-labelledby="properties-dashboard-title">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 id="properties-dashboard-title" className="text-base font-semibold text-[#1d2b23]">Minhas propriedades</h2>
                    <p className="mt-1 text-xs text-[#7a8780]">Propriedades vinculadas à sua conta</p>
                  </div>
                  <MapPinned size={18} className="text-[#168150]" aria-hidden="true" />
                </div>

                <div className="mt-4 overflow-hidden rounded-xl border border-[#e6ece8]">
                  {carregando ? (
                    <div className="grid min-h-36 place-items-center p-5 text-sm text-[#6f7c74]">Carregando propriedades...</div>
                  ) : propriedades.length ? (
                    <ol className="divide-y divide-[#edf1ee]">
                      {propriedades.slice(0, 5).map((propriedade, index) => (
                        <li key={propriedade.id} className="grid grid-cols-[28px_minmax(0,1fr)] items-center gap-2 px-3 py-3 text-sm">
                          <span className="text-xs font-semibold text-[#8a958f]">{index + 1}</span>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[#2d3a33]">{propriedade.nome}</p>
                            <p className="mt-0.5 truncate text-xs text-[#7a8780]">{propriedade.cidade} - {propriedade.uf}</p>
                          </div>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <div className="grid min-h-36 place-items-center p-5 text-center text-sm text-[#6f7c74]">
                      Nenhuma propriedade cadastrada.
                    </div>
                  )}
                </div>
              </section>

              <section className="rounded-[22px] border border-[#e0e7e2] bg-white p-5 shadow-sm sm:p-6" aria-labelledby="latest-readings-title">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 id="latest-readings-title" className="text-base font-semibold text-[#1d2b23]">Últimas leituras</h2>
                    <p className="mt-1 text-xs text-[#7a8780]">Dados recentes dos sensores da produção</p>
                  </div>
                  <Activity size={18} className="text-[#168150]" aria-hidden="true" />
                </div>

                <div className="mt-4">
                  <LeiturasTabela
                    linhas={recentes.linhas}
                    carregando={recentes.carregando}
                    erro={recentes.erro}
                    vazio="Nenhuma leitura recebida ainda para os seus sensores."
                  />
                </div>
              </section>
            </div>
          </section>
        ) : (
          <section className="mt-5" role="tabpanel" aria-label="Acompanhamento da produção">
            <div className="rounded-[22px] border border-[#e0e7e2] bg-white p-5 shadow-sm sm:p-6 lg:p-7">
              <h1 className="text-[clamp(1.55rem,2.6vw,2rem)] font-semibold tracking-[-0.035em] text-[#18251e]">
                Acompanhamento da produção
              </h1>
              <p className="mt-1 text-sm text-[#6f7c74]">Monitore as condições dos seus lotes e acompanhe suas leituras.</p>
            </div>

            <section className="mt-4 rounded-[22px] border border-[#e0e7e2] bg-white p-5 shadow-sm sm:p-6" aria-labelledby="dashboard-filters-title">
              <div className="flex items-center gap-2 text-[#26372e]">
                <SlidersHorizontal size={17} aria-hidden="true" />
                <h2 id="dashboard-filters-title" className="text-sm font-semibold">Filtrar por:</h2>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 xl:items-end">
                <FilterSelect
                  id="dashboard-propriedade"
                  label="Propriedade"
                  value={propriedadeFiltro}
                  onChange={mudarPropriedade}
                  disabled={carregando}
                >
                  <option value="">Todas as propriedades</option>
                  {propriedades.map((propriedade) => (
                    <option key={propriedade.id} value={String(propriedade.id)}>{propriedade.nome}</option>
                  ))}
                </FilterSelect>

                <FilterSelect
                  id="dashboard-cultura"
                  label="Cultura"
                  value={culturaFiltro}
                  onChange={mudarCultura}
                  disabled={carregando || culturasErro}
                >
                  <option value="">{culturasErro ? 'Culturas indisponíveis' : 'Todas as culturas'}</option>
                  {culturas.map((cultura) => (
                    <option key={cultura.id} value={String(cultura.id)}>
                      {cultura.variedade ? `${cultura.nome} (${cultura.variedade})` : cultura.nome}
                    </option>
                  ))}
                </FilterSelect>

                <FilterSelect id="dashboard-lote" label="Lote" value={loteFiltro} onChange={mudarLote} disabled={carregando}>
                  <option value="">Todos os lotes</option>
                  {lotesDoFiltro.map((lote) => (
                    <option key={lote.id} value={String(lote.id)}>{lote.identificacao}</option>
                  ))}
                </FilterSelect>

                <FilterSelect id="dashboard-sensor" label="Sensor" value={sensorFiltro} onChange={setSensorFiltro} disabled={carregando}>
                  <option value="">Todos os sensores</option>
                  {sensoresDoFiltro.map((sensor) => (
                    <option key={sensor.id} value={String(sensor.id)}>{sensor.codigo}</option>
                  ))}
                </FilterSelect>

                <FilterSelect
                  id="dashboard-periodo"
                  label="Período das leituras"
                  value={periodoFiltro}
                  onChange={mudarPeriodo}
                  describedBy="dashboard-periodo-ajuda"
                >
                  {OPCOES_PERIODO.map((opcao) => (
                    <option key={opcao.valor} value={opcao.valor}>{opcao.texto}</option>
                  ))}
                </FilterSelect>
              </div>

              {periodoFiltro === 'personalizado' ? (
                <fieldset className="mt-3 grid gap-3 sm:grid-cols-2 lg:max-w-xl">
                  <legend className="sr-only">Período personalizado</legend>
                  <DateField
                    id="dashboard-de"
                    label="De"
                    value={deFiltro}
                    erro={errosPeriodo.de}
                    onChange={(valor) => {
                      setDeFiltro(valor)
                      setErrosPeriodo({})
                    }}
                  />
                  <DateField
                    id="dashboard-ate"
                    label="Até"
                    value={ateFiltro}
                    erro={errosPeriodo.ate}
                    onChange={(valor) => {
                      setAteFiltro(valor)
                      setErrosPeriodo({})
                    }}
                  />
                </fieldset>
              ) : null}

              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p id="dashboard-periodo-ajuda" className="text-xs leading-5 text-[#526158]">
                  O período filtra só as leituras. Os alertas mostram sempre a situação atual.
                </p>
                <button
                  type="button"
                  onClick={aplicarFiltros}
                  disabled={producao.carregando}
                  className="min-h-11 shrink-0 rounded-xl bg-[#009B4D] px-5 text-sm font-semibold text-white transition hover:bg-[#008844] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#009B4D]/20 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Aplicar filtros
                </button>
              </div>

              <div className="mt-6">
                <LeiturasTabela
                  linhas={producao.linhas}
                  carregando={producao.carregando}
                  erro={producao.erro}
                  vazio="Nenhuma leitura encontrada para estes filtros."
                  paginacao={producao.paginacao}
                  onPagina={(pagina) => void carregarProducao(aplicados, pagina)}
                />
              </div>
            </section>

            <div className="mt-4">
              <AlertasPainel estado={alertasProducao} />
            </div>

            {/* Carrega sozinho: 404 ou erro aqui não afeta o restante do Dashboard. */}
            <PrevisaoProdutividade />

            <PrecosMercado />
          </section>
        )}
      </main>
    </AppShell>
  )
}

interface FilterSelectProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  describedBy?: string
  children: ReactNode
}

FilterSelect.displayName = 'FilterSelect'

const classeCampoFiltro =
  'min-h-11 w-full rounded-xl border border-[#dce4df] bg-[#f6f8f7] px-3 text-sm text-[#35453c] outline-none transition focus:border-[#009B4D] focus:ring-4 focus:ring-[#009B4D]/10 disabled:cursor-not-allowed disabled:opacity-60'

function FilterSelect({ id, label, value, onChange, disabled = false, describedBy, children }: FilterSelectProps) {
  return (
    <label htmlFor={id} className="block">
      <span className="mb-1.5 block text-xs font-semibold text-[#526158]">{label}</span>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        aria-describedby={describedBy}
        className={classeCampoFiltro}
      >
        {children}
      </select>
    </label>
  )
}

interface DateFieldProps {
  id: string
  label: string
  value: string
  erro?: string
  onChange: (value: string) => void
}

// Data AAAA-MM-DD (dia UTC no backend). O erro fica ligado ao campo e não depende só da cor.
function DateField({ id, label, value, erro, onChange }: DateFieldProps) {
  const erroId = `${id}-erro`
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-[#526158]">{label}</label>
      <input
        id={id}
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? erroId : undefined}
        className={`${classeCampoFiltro} ${erro ? 'border-red-600' : ''}`}
      />
      {erro ? (
        <p id={erroId} role="alert" className="mt-1 text-xs font-medium text-red-700">
          {erro}
        </p>
      ) : null}
    </div>
  )
}