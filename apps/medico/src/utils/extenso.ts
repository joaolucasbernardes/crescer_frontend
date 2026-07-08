// Valor monetário por extenso em pt-BR, para o recibo. Ex.: 1234.5 →
// "mil duzentos e trinta e quatro reais e cinquenta centavos".

const UNIDADES = [
  '',
  'um',
  'dois',
  'três',
  'quatro',
  'cinco',
  'seis',
  'sete',
  'oito',
  'nove',
  'dez',
  'onze',
  'doze',
  'treze',
  'quatorze',
  'quinze',
  'dezesseis',
  'dezessete',
  'dezoito',
  'dezenove',
]
const DEZENAS = [
  '',
  '',
  'vinte',
  'trinta',
  'quarenta',
  'cinquenta',
  'sessenta',
  'setenta',
  'oitenta',
  'noventa',
]
const CENTENAS = [
  '',
  'cento',
  'duzentos',
  'trezentos',
  'quatrocentos',
  'quinhentos',
  'seiscentos',
  'setecentos',
  'oitocentos',
  'novecentos',
]

// Trecho de 0 a 999.
function trecho(n: number): string {
  if (n === 0) return ''
  if (n === 100) return 'cem'
  const parts: string[] = []
  const centena = Math.floor(n / 100)
  if (centena) parts.push(CENTENAS[centena])
  const resto = n % 100
  if (resto > 0 && resto < 20) {
    parts.push(UNIDADES[resto])
  } else {
    const dezena = Math.floor(resto / 10)
    const unidade = resto % 10
    if (dezena) parts.push(DEZENAS[dezena])
    if (unidade) parts.push(UNIDADES[unidade])
  }
  return parts.join(' e ')
}

function inteiroPorExtenso(n: number): string {
  if (n === 0) return 'zero'
  const milhoes = Math.floor(n / 1_000_000)
  const milhares = Math.floor((n % 1_000_000) / 1000)
  const centenas = n % 1000
  const parts: string[] = []
  if (milhoes) parts.push(milhoes === 1 ? 'um milhão' : `${trecho(milhoes)} milhões`)
  if (milhares) parts.push(milhares === 1 ? 'mil' : `${trecho(milhares)} mil`)
  if (centenas) parts.push(trecho(centenas))
  return parts.join(' e ')
}

/** Valor em reais por extenso, com reais e centavos. */
export function valorPorExtenso(value: number): string {
  const reais = Math.floor(value)
  const centavos = Math.round((value - reais) * 100)
  const parts: string[] = []
  if (reais > 0) parts.push(`${inteiroPorExtenso(reais)} ${reais === 1 ? 'real' : 'reais'}`)
  if (centavos > 0) {
    parts.push(`${inteiroPorExtenso(centavos)} ${centavos === 1 ? 'centavo' : 'centavos'}`)
  }
  if (parts.length === 0) return 'zero real'
  return parts.join(' e ')
}
