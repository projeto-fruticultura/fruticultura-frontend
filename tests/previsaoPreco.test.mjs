import { test } from 'node:test'
import assert from 'node:assert/strict'
import { descreverVariacao, nomeAlgoritmo, tendenciaPreco } from '../src/lib/previsaoPreco.ts'

test('previsão de preço classifica alta, queda e estabilidade', () => {
  assert.equal(tendenciaPreco(3.1), 'ALTA')
  assert.equal(tendenciaPreco(-9.72), 'QUEDA')
  assert.equal(tendenciaPreco(0), 'ESTAVEL')
  assert.equal(tendenciaPreco(0.004), 'ESTAVEL')
  assert.equal(tendenciaPreco(Number.NaN), 'ESTAVEL')
})

test('variação é descrita por extenso, sem depender de cor', () => {
  assert.equal(descreverVariacao(-9.72), 'Queda de 9,72%')
  assert.equal(descreverVariacao(2.5), 'Alta de 2,5%')
  assert.equal(descreverVariacao(0), 'Estável (0%)')
})

test('nomes de algoritmo ficam legíveis para o produtor', () => {
  assert.equal(nomeAlgoritmo('Regressao_Linear'), 'Regressão linear')
  assert.equal(nomeAlgoritmo('LightGBM'), 'LightGBM')
  assert.equal(nomeAlgoritmo('Novo_Modelo_X'), 'Novo Modelo X')
})
