import { useEffect, useState } from 'react'
import { Minus, RefreshCw, TrendingDown, TrendingUp } from 'lucide-react'
import { botaoSecundario, cartao } from '@/components/app/produtor/ProdutorUi'
import { FeedbackMessage } from '@/components/ui/FeedbackMessage'
import { formatarData, formatarMoeda, formatarNumero } from '@/lib/formatar'
import { descreverVariacao, nomeAlgoritmo, tendenciaPreco } from '@/lib/previsaoPreco'
import { ApiError } from '@/services/api'
import { precoService } from '@/services/precoService'
import type { PrevisaoPrecoResposta } from '@/types/api'

const INDISPONIVEL = 'Previsão indisponível no momento. Tente novamente mais tarde.'

const estiloTendencia = {
  ALTA: { Icone: TrendingUp, cor: 'text-[#145a37]' },
  QUEDA: { Icone: TrendingDown, cor: 'text-red-700' },
  ESTAVEL: { Icone: Minus, cor: 'text-[#435249]' },
} as const

const numero = (valor: unknown) => typeof valor === 'number' && Number.isFinite(valor)

// Resposta incompleta é tratada como indisponível, para não exibir "NaN" ou valores vazios.
function respostaValida(dados: PrevisaoPrecoResposta | undefined) {
  const p = dados?.previsaoProximaSemana
  return Boolean(
    p &&
      numero(p.precoAtualRKg) &&
      numero(p.precoPrevistoRKg) &&
      numero(p.variacaoPrevistaPct) &&
      typeof p.dataUltimaCotacao === 'string' &&
      dados?.metricasVencedor &&
      numero(dados.metricasVencedor.mapePct),
  )
}

interface Consulta {
  versao: number
  dados: PrevisaoPrecoResposta | null
  erro: string
}

export function PrevisaoPrecoGoiaba() {
  const [versao, setVersao] = useState(0)
  const [consulta, setConsulta] = useState<Consulta>()

  useEffect(() => {
    let ativo = true
    void precoService
      .previsaoGoiaba()
      .then((resposta) => {
        if (!ativo) return
        setConsulta(
          respostaValida(resposta)
            ? { versao, dados: resposta, erro: '' }
            : { versao, dados: null, erro: INDISPONIVEL },
        )
      })
      .catch((error: unknown) => {
        if (!ativo) return
        // Sem console.*: a mensagem vem do backend ou do apiRequest, nunca token ou cabeçalhos.
        const erro =
          error instanceof ApiError && error.status === 503
            ? INDISPONIVEL
            : error instanceof ApiError
              ? error.message
              : 'Não foi possível consultar a previsão de preço.'
        setConsulta({ versao, dados: null, erro })
      })
    return () => {
      ativo = false
    }
  }, [versao])

  // Carregando enquanto a resposta guardada for de uma consulta anterior.
  const carregando = consulta?.versao !== versao
  const dados = carregando ? null : (consulta?.dados ?? null)
  const erro = carregando ? '' : (consulta?.erro ?? '')
  const previsao = dados?.previsaoProximaSemana
  const tendencia = previsao ? tendenciaPreco(previsao.variacaoPrevistaPct) : 'ESTAVEL'
  const { Icone, cor } = estiloTendencia[tendencia]

  return (
    <section
      className={`${cartao} mb-5`}
      aria-labelledby="previsao-goiaba"
      aria-busy={carregando}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="previsao-goiaba" className="text-base font-semibold text-[#1d2b23]">
            Previsão de preço da goiaba (semana seguinte)
          </h2>
          <p className="mt-1 text-xs leading-5 text-[#526158]">
            Referência: AMA/BA – Juazeiro · preço por kg
          </p>
        </div>
        <button
          type="button"
          className={botaoSecundario}
          disabled={carregando}
          onClick={() => setVersao((v) => v + 1)}
          aria-label="Atualizar previsão de preço da goiaba"
        >
          <RefreshCw size={16} aria-hidden="true" className={carregando ? 'animate-spin' : ''} /> Atualizar
        </button>
      </div>

      {carregando ? (
        <p role="status" className="text-sm text-[#526158]">
          Consultando previsão de preço...
        </p>
      ) : erro || !dados || !previsao ? (
        <FeedbackMessage variant="error">{erro || INDISPONIVEL}</FeedbackMessage>
      ) : (
        <>
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[#e6ece8] bg-[#fbfcfb] px-4 py-4">
              <dt className="text-xs font-semibold text-[#526158]">Preço atual</dt>
              <dd className="mt-2 text-2xl font-semibold text-[#1b2821]">
                {formatarMoeda(previsao.precoAtualRKg)}
                <span className="text-sm font-medium text-[#526158]"> /kg</span>
              </dd>
              <dd className="mt-1 text-xs text-[#526158]">
                Última cotação em {formatarData(previsao.dataUltimaCotacao)}
              </dd>
            </div>

            <div className="rounded-xl border border-[#e6ece8] bg-[#fbfcfb] px-4 py-4">
              <dt className="text-xs font-semibold text-[#526158]">Preço previsto</dt>
              <dd className="mt-2 text-2xl font-semibold text-[#145a37]">
                {formatarMoeda(previsao.precoPrevistoRKg)}
                <span className="text-sm font-medium text-[#526158]"> /kg</span>
              </dd>
              <dd className="mt-1 text-xs text-[#526158]">
                Semana seguinte à cotação de {formatarData(previsao.dataUltimaCotacao)}
              </dd>
            </div>

            <div className="rounded-xl border border-[#e6ece8] bg-[#fbfcfb] px-4 py-4">
              <dt className="text-xs font-semibold text-[#526158]">Variação prevista</dt>
              <dd className={`mt-2 flex items-center gap-2 text-xl font-semibold ${cor}`}>
                <Icone size={22} aria-hidden="true" className="shrink-0" />
                {descreverVariacao(previsao.variacaoPrevistaPct)}
              </dd>
              <dd className="mt-1 text-xs text-[#526158]">Em relação ao preço atual</dd>
            </div>

            <div className="rounded-xl border border-[#e6ece8] bg-[#fbfcfb] px-4 py-4">
              <dt className="text-xs font-semibold text-[#526158]">Modelo e erro médio</dt>
              <dd className="mt-2 text-base font-semibold text-[#1b2821]">
                {nomeAlgoritmo(dados.algoritmoVencedor)}
              </dd>
              <dd className="mt-1 text-xs leading-5 text-[#526158]">
                <abbr title="Erro percentual absoluto médio">MAPE</abbr>:{' '}
                {formatarNumero(dados.metricasVencedor.mapePct, 2)}% — nos testes, as previsões
                erraram em média esse percentual.
              </dd>
            </div>
          </dl>

          <div className="mt-4">
            <FeedbackMessage variant="info">
              {`Estimativa experimental, calculada a partir do histórico de preços. Não é garantia de preço de venda: o valor real pode ficar acima ou abaixo do previsto. Use como apoio, junto com as cotações do dia.`}
            </FeedbackMessage>
          </div>
        </>
      )}
    </section>
  )
}
