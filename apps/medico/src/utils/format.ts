// Formatação de datas/horas em pt-BR para a interface. O armazenamento é sempre ISO/UTC.

const dateFmt = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' })
const dateTimeFmt = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' })
const moneyFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

/** Valor em reais → moeda pt-BR (R$ 1.234,56). Use com nums-tabular para alinhar os dígitos. */
export function formatMoney(value: number | null | undefined): string {
  if (value == null) return '—'
  return moneyFmt.format(value)
}

/** Data ISO (yyyy-MM-dd) → dd/mm/aaaa, sem deslocar fuso. */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const [y, m, d] = iso.split('T')[0].split('-').map(Number)
  return dateFmt.format(new Date(y, m - 1, d))
}

/** Instante ISO (UTC) → data e hora locais. */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  return dateTimeFmt.format(new Date(iso))
}

/** Idade em dias → texto amigável (dias, meses ou anos e meses). */
export function formatAge(days: number): string {
  if (days < 31) return `${days} dia${days === 1 ? '' : 's'}`
  const months = Math.floor(days / 30.4375)
  if (months < 24) return `${months} ${months === 1 ? 'mês' : 'meses'}`
  const years = Math.floor(months / 12)
  const rest = months % 12
  return rest ? `${years}a ${rest}m` : `${years} anos`
}
