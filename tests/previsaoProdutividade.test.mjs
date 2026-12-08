import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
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
} from '../src/lib/previsaoProdutividade.ts'

const resposta = {
  municipio: 'Petrolina (PE)',
  produto: 'Manga',
  anoPrevisao: 2026,
  produtividadePrevistaTHa: 25,
  metodo: 'Persistencia',
  status: 'EXPERIMENTAL',
  unidade: 't/ha',
}

test('padrão é Petrolina (PE) + Manga, e ambos estão nas opções', () => {
  assert.equal(MUNICIPIO_PADRAO, 'Petrolina (PE)')
  assert.equal(FRUTA_PADRAO, 'Manga')
  assert.ok(MUNICIPIOS_PREVISAO.includes(MUNICIPIO_PADRAO))
  assert.ok(FRUTAS_PREVISAO.includes(FRUTA_PADRAO))
  assert.equal(MUNICIPIOS_PREVISAO.length, 6)
  assert.deepEqual([...FRUTAS_PREVISAO], ['Goiaba', 'Manga', 'Uva'])
})

test('produtividade é formatada em pt-BR com t/ha', () => {
  assert.equal(formatarProdutividade(25), '25 t/ha')
  assert.equal(formatarProdutividade(52.202), '52,2 t/ha')
  assert.equal(formatarProdutividade(24.989), '25 t/ha')
  assert.equal(formatarProdutividade(15.549), '15,5 t/ha')
})

test('método Persistência aparece em texto claro, com ou sem acento', () => {
  const esperado = 'Persistência: repete o último valor observado'
  assert.equal(descreverMetodo('Persistencia'), esperado)
  assert.equal(descreverMetodo('Persistência'), esperado)
  assert.equal(descreverMetodo(' PERSISTENCIA '), esperado)
  assert.equal(descreverMetodo('Media_Movel'), 'Media Movel')
})

test('resposta incompleta ou com número inválido é rejeitada', () => {
  assert.equal(previsaoProdutividadeValida(resposta), true)
  assert.equal(previsaoProdutividadeValida(null), false)
  assert.equal(previsaoProdutividadeValida(undefined), false)
  assert.equal(previsaoProdutividadeValida({ ...resposta, produtividadePrevistaTHa: Number.NaN }), false)
  assert.equal(previsaoProdutividadeValida({ ...resposta, produtividadePrevistaTHa: -1 }), false)
  assert.equal(previsaoProdutividadeValida({ ...resposta, produtividadePrevistaTHa: '25' }), false)
  assert.equal(previsaoProdutividadeValida({ ...resposta, anoPrevisao: 2026.5 }), false)
  assert.equal(previsaoProdutividadeValida({ ...resposta, metodo: undefined }), false)
})

test('404 vira "sem previsão"; falha de rede e 503 viram indisponível', () => {
  assert.equal(mensagemErroProdutividade(404, 'Não existe previsão...'), SEM_PREVISAO)
  assert.equal(mensagemErroProdutividade(503, 'x'), PREVISAO_INDISPONIVEL)
  assert.equal(mensagemErroProdutividade(undefined), PREVISAO_INDISPONIVEL)
  assert.equal(mensagemErroProdutividade(400, 'Informe municipio, produto e ano válido (AAAA).'),
    'Informe municipio, produto e ano válido (AAAA).')
  assert.equal(mensagemErroProdutividade(500, ''), PREVISAO_INDISPONIVEL)
})

test('aviso do backend não repete "Estimativa experimental"', () => {
  const avisoBackend =
    'Estimativa experimental. A procedência e a consistência dos dados históricos ainda dependem de auditoria.'
  assert.equal(
    complementoAviso(avisoBackend),
    'A procedência e a consistência dos dados históricos ainda dependem de auditoria.',
  )
  assert.equal(complementoAviso('ESTIMATIVA EXPERIMENTAL.  Dados em revisão.'), 'Dados em revisão.')
  assert.equal(complementoAviso('Estimativa experimental.'), '')
  assert.equal(complementoAviso('Estimativa experimental'), '')
  // Só remove a frase inteira: não corta "Estimativa experimental, regional..." no meio.
  assert.equal(
    complementoAviso('Estimativa experimental, regional e sem auditoria.'),
    'Estimativa experimental, regional e sem auditoria.',
  )
  assert.equal(complementoAviso('Dados em revisão.'), 'Dados em revisão.')
  assert.equal(complementoAviso(undefined), '')
  assert.equal(complementoAviso(null), '')
  assert.equal(complementoAviso('   '), '')
})
