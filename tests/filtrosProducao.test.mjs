import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  MENSAGENS_PERIODO,
  OPCOES_PERIODO,
  dataValida,
  filtrarLotes,
  filtrarSensores,
  montarFiltrosProducao,
  validarPeriodo,
} from '../src/lib/filtrosProducao.ts'

const vazio = { propriedadeId: '', loteId: '', sensorId: '', culturaId: '', periodo: 'todo', de: '', ate: '' }

test('opções de período, com "Todo o período" primeiro (padrão)', () => {
  assert.deepEqual(
    OPCOES_PERIODO.map((o) => o.texto),
    ['Todo o período', 'Últimas 24 horas', 'Últimos 7 dias', 'Últimos 30 dias', 'Personalizado'],
  )
  assert.equal(OPCOES_PERIODO[0].valor, 'todo')
})

test('"Todo o período" não envia periodo nem de/ate', () => {
  const r = montarFiltrosProducao({ ...vazio, de: '2026-01-01', ate: '2026-01-31' })
  assert.equal(r.ok, true)
  assert.equal(r.leituras.periodo, undefined)
  assert.equal(r.leituras.de, undefined)
  assert.equal(r.leituras.ate, undefined)
})

test('período abreviado envia só periodo, mesmo com datas preenchidas', () => {
  for (const periodo of ['24h', '7d', '30d']) {
    const r = montarFiltrosProducao({ ...vazio, periodo, de: '2026-01-01', ate: '2026-01-31' })
    assert.equal(r.ok, true)
    assert.equal(r.leituras.periodo, periodo)
    assert.equal(r.leituras.de, undefined)
    assert.equal(r.leituras.ate, undefined)
  }
})

test('personalizado envia só de/ate, nunca periodo', () => {
  const r = montarFiltrosProducao({ ...vazio, periodo: 'personalizado', de: '2026-11-01', ate: '2026-11-30' })
  assert.equal(r.ok, true)
  assert.equal(r.leituras.periodo, undefined)
  assert.equal(r.leituras.de, '2026-11-01')
  assert.equal(r.leituras.ate, '2026-11-30')

  const soDe = montarFiltrosProducao({ ...vazio, periodo: 'personalizado', de: '2026-11-01' })
  assert.equal(soDe.ok, true)
  assert.equal(soDe.leituras.de, '2026-11-01')
  assert.equal('ate' in soDe.leituras, false)

  // Mesmo dia nas duas pontas é válido (limites inclusivos).
  const mesmoDia = montarFiltrosProducao({ ...vazio, periodo: 'personalizado', de: '2026-11-05', ate: '2026-11-05' })
  assert.equal(mesmoDia.ok, true)
})

test('personalizado com De depois de Até é recusado antes da API', () => {
  const r = montarFiltrosProducao({ ...vazio, periodo: 'personalizado', de: '2026-12-10', ate: '2026-12-01' })
  assert.equal(r.ok, false)
  assert.deepEqual(r.erros, { de: MENSAGENS_PERIODO.ordem })
})

test('personalizado sem datas ou com data inexistente é recusado', () => {
  assert.deepEqual(validarPeriodo('', ''), { de: MENSAGENS_PERIODO.vazio })
  assert.deepEqual(validarPeriodo('2026-02-30', ''), { de: MENSAGENS_PERIODO.invalida })
  assert.deepEqual(validarPeriodo('', '31/12/2026'), { ate: MENSAGENS_PERIODO.invalida })
  // Data inválida não vira também erro de ordem.
  assert.deepEqual(validarPeriodo('2026-13-01', '2026-01-01'), { de: MENSAGENS_PERIODO.invalida })
  assert.deepEqual(validarPeriodo('2026-01-01', '2026-01-31'), {})
})

test('dataValida aceita só AAAA-MM-DD de um dia que existe', () => {
  assert.equal(dataValida('2026-12-08'), true)
  assert.equal(dataValida('2028-02-29'), true)
  assert.equal(dataValida('2026-02-29'), false)
  assert.equal(dataValida('2026-12-8'), false)
  assert.equal(dataValida(''), false)
})

test('cultura vai para leituras e alertas; período só para leituras', () => {
  const r = montarFiltrosProducao({
    ...vazio,
    propriedadeId: '2',
    loteId: '5',
    sensorId: '9',
    culturaId: '3',
    periodo: '7d',
  })
  assert.equal(r.ok, true)
  assert.deepEqual(r.leituras, { propriedadeId: 2, loteId: 5, sensorId: 9, culturaId: 3, periodo: '7d' })
  assert.deepEqual(r.alertas, { propriedadeId: 2, loteId: 5, culturaId: 3 })
})

test('id vazio ou inválido não vira parâmetro', () => {
  const r = montarFiltrosProducao({ ...vazio, culturaId: '', propriedadeId: 'abc', loteId: '0' })
  assert.equal(r.ok, true)
  assert.equal(r.leituras.culturaId, undefined)
  assert.equal(r.leituras.propriedadeId, undefined)
  assert.equal(r.leituras.loteId, undefined)
})

const lotes = [
  { id: 1, propriedadeId: 10, culturaId: 3 },
  { id: 2, propriedadeId: 10, culturaId: 4 },
  { id: 3, propriedadeId: 20, culturaId: 3 },
]
const sensores = [
  { id: 100, loteId: 1 },
  { id: 200, loteId: 2 },
  { id: 300, loteId: 3 },
]

test('cultura restringe a lista de lotes, junto com a propriedade', () => {
  assert.deepEqual(filtrarLotes(lotes, '', '').map((l) => l.id), [1, 2, 3])
  assert.deepEqual(filtrarLotes(lotes, '', '3').map((l) => l.id), [1, 3])
  assert.deepEqual(filtrarLotes(lotes, '10', '').map((l) => l.id), [1, 2])
  assert.deepEqual(filtrarLotes(lotes, '10', '3').map((l) => l.id), [1])
  assert.deepEqual(filtrarLotes(lotes, '20', '4'), [])
})

test('sensores seguem os lotes visíveis (e o lote escolhido)', () => {
  const daCultura3 = filtrarLotes(lotes, '', '3')
  assert.deepEqual(filtrarSensores(sensores, daCultura3, '', true).map((s) => s.id), [100, 300])
  assert.deepEqual(filtrarSensores(sensores, daCultura3, '3', true).map((s) => s.id), [300])
  assert.deepEqual(filtrarSensores(sensores, lotes, '', false).map((s) => s.id), [100, 200, 300])
})
