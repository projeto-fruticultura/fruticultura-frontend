import { useEffect, useState } from 'react'
import { RefreshCw, Sprout } from 'lucide-react'
import { Campo, botaoSecundario, campo, cartao } from '@/components/app/produtor/ProdutorUi'
import { FeedbackMessage } from '@/components/ui/FeedbackMessage'
import {
  ANO_PREVISAO_PRODUTIVIDADE,
  FRUTAS_PREVISAO,
  FRUTA_PADRAO,
  MUNICIPIOS_PREVISAO,
  MUNICIPIO_PADRAO,
  PREVISAO_INDISPONIVEL,
  SEM_PREVISAO,
  complementoAviso,
  descreverMetodo,
  formatarProdutividade,
  mensagemErroProdutividade,
  previsaoProdutividadeValida,
} from '@/lib/previsaoProdutividade'
import { ApiError } from '@/services/api'
import { produtividadeService } from '@/services/produtividadeService'
import type { PrevisaoProdutividadeResposta } from '@/types/api'

interface Consulta {
  chave: string
  dados: PrevisaoProdutividadeResposta | null
  erro: string
}

export function PrevisaoProdutividade() {
  const [municipio, setMunicipio] = useState<string>(MUNICIPIO_PADRAO)
  const [fruta, setFruta] = useState<string>(FRUTA_PADRAO)
  const [versao, setVersao] = useState(0)
  const [consulta, setConsulta] = useState<Consulta>()

  // A chave identifica a seleção atual: uma resposta de seleção anterior nunca é exibida.
  const chave = `${municipio}|${fruta}|${versao}`

  useEffect(() => {
    let ativo = true
    void produtividadeService
      .previsao(municipio, fruta, ANO_PREVISAO_PRODUTIVIDADE)
      .then((resposta) => {
        if (!ativo) return
        setConsulta(
          previsaoProdutividadeValida(resposta)
            ? { chave, dados: resposta, erro: '' }
            : { chave, dados: null, erro: PREVISAO_INDISPONIVEL },
        )
      })
      .catch((error: unknown) => {
        if (!ativo) return
        // Sem console.*: a mensagem vem do backend ou do apiRequest, nunca token ou cabeçalhos.
        const erro =
          error instanceof ApiError
            ? mensagemErroProdutividade(error.status, error.message)
            : mensagemErroProdutividade(undefined)
        setConsulta({ chave, dados: null, erro })
      })
    return () => {
      ativo = false
    }
  }, [chave, municipio, fruta])

  const carregando = consulta?.chave !== chave
  const dados = carregando ? null : (consulta?.dados ?? null)
  const erro = carregando ? '' : (consulta?.erro ?? '')
  // Sem repetir "Estimativa experimental", que o texto do front já diz.
  const avisoBackend = complementoAviso(dados?.aviso)

  return (
    <section className={`${cartao} mt-4`} aria-labelledby="previsao-produtividade" aria-busy={carregando}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="previsao-produtividade" className="flex items-center gap-2 text-base font-semibold text-[#1d2b23]">
            <Sprout size={18} className="text-[#168150]" aria-hidden="true" />
            Previsão de produtividade ({ANO_PREVISAO_PRODUTIVIDADE})
          </h2>
          <p className="mt-1 text-xs leading-5 text-[#526158]">
            Estimativa regional por município, em toneladas por hectare
          </p>
        </div>
        <button
          type="button"
          className={botaoSecundario}
          disabled={carregando}
          onClick={() => setVersao((v) => v + 1)}
          aria-label="Atualizar previsão de produtividade"
        >
          <RefreshCw size={16} aria-hidden="true" className={carregando ? 'animate-spin' : ''} /> Atualizar
        </button>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <Campo rotulo="Município">
          <select className={campo} value={municipio} onChange={(e) => setMunicipio(e.target.value)}>
            {MUNICIPIOS_PREVISAO.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Fruta">
          <select className={campo} value={fruta} onChange={(e) => setFruta(e.target.value)}>
            {FRUTAS_PREVISAO.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </Campo>
      </div>

      {carregando ? (
        <p role="status" className="text-sm text-[#526158]">
          Consultando previsão de produtividade...
        </p>
      ) : erro === SEM_PREVISAO ? (
        <FeedbackMessage variant="info">{SEM_PREVISAO}</FeedbackMessage>
      ) : erro || !dados ? (
        <FeedbackMessage variant="error">{erro || PREVISAO_INDISPONIVEL}</FeedbackMessage>
      ) : (
        <>
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl border border-[#e6ece8] bg-[#fbfcfb] px-4 py-4">
              <dt className="text-xs font-semibold text-[#526158]">Produtividade prevista</dt>
              <dd className="mt-2 text-2xl font-semibold text-[#145a37]">
                {formatarProdutividade(dados.produtividadePrevistaTHa)}
              </dd>
              <dd className="mt-1 text-xs text-[#526158]">Média do município, não de um lote</dd>
            </div>

            <div className="rounded-xl border border-[#e6ece8] bg-[#fbfcfb] px-4 py-4">
              <dt className="text-xs font-semibold text-[#526158]">Município, fruta e ano</dt>
              <dd className="mt-2 text-base font-semibold text-[#1b2821]">{dados.municipio}</dd>
              <dd className="mt-1 text-sm text-[#435249]">
                {dados.produto} · {dados.anoPrevisao}
              </dd>
            </div>

            <div className="rounded-xl border border-[#e6ece8] bg-[#fbfcfb] px-4 py-4 sm:col-span-2 lg:col-span-1">
              <dt className="text-xs font-semibold text-[#526158]">Método</dt>
              <dd className="mt-2 text-sm font-semibold leading-6 text-[#1b2821]">{descreverMetodo(dados.metodo)}</dd>
            </div>
          </dl>

          <div className="mt-4">
            <FeedbackMessage variant="info">
              {`Estimativa experimental e regional: vale para o município como um todo, não para o seu lote ou propriedade. A produtividade real depende do manejo, do clima e da safra. Use como referência, não como garantia.${avisoBackend ? ` ${avisoBackend}` : ''}`}
            </FeedbackMessage>
          </div>
        </>
      )}
    </section>
  )
}
