// Formatação para a interface: datas em pt-BR e idade da criança em texto legível.

/** Data ISO (YYYY-MM-DD ou completa) formatada como dd/mm/aaaa. Vazio vira '—'. */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso.length <= 10 ? `${iso}T00:00:00` : iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('pt-BR')
}

/** Instante ISO (UTC) → data e hora locais curtas (dd/mm, hh:mm). Vazio vira '—'. */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * Idade da criança em texto acolhedor a partir da data de nascimento: "recém-nascido", "3 meses",
 * "1 ano e 2 meses". Calcula anos/meses relativos a {@link now} (injetável para testes).
 */
export function ageLabel(birthDate: string, now: Date = new Date()): string {
  const birth = new Date(`${birthDate}T00:00:00`)
  if (Number.isNaN(birth.getTime())) return '—'

  let months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth())
  if (now.getDate() < birth.getDate()) months -= 1
  if (months < 0) months = 0

  if (months === 0) {
    const days = Math.floor((now.getTime() - birth.getTime()) / 86_400_000)
    if (days <= 1) return 'recém-nascido'
    return `${days} dias`
  }

  const years = Math.floor(months / 12)
  const rem = months % 12
  if (years === 0) return `${months} ${months === 1 ? 'mês' : 'meses'}`

  const yearPart = `${years} ${years === 1 ? 'ano' : 'anos'}`
  if (rem === 0) return yearPart
  return `${yearPart} e ${rem} ${rem === 1 ? 'mês' : 'meses'}`
}

/** Meses completos entre o nascimento e uma data (ambas ISO). Nunca negativo. */
export function monthsBetween(birthDate: string, onDate: string): number {
  const birth = new Date(`${birthDate.slice(0, 10)}T00:00:00`)
  const on = new Date(`${onDate.slice(0, 10)}T00:00:00`)
  if (Number.isNaN(birth.getTime()) || Number.isNaN(on.getTime())) return 0

  let months = (on.getFullYear() - birth.getFullYear()) * 12 + (on.getMonth() - birth.getMonth())
  if (on.getDate() < birth.getDate()) months -= 1
  return Math.max(months, 0)
}

/**
 * Idade em meses como rótulo de calendário vacinal: "Ao nascer", "2 meses", "1 ano",
 * "1 ano e 3 meses" — os mesmos marcos da caderneta de papel.
 */
export function monthsLabel(months: number): string {
  if (months <= 0) return 'Ao nascer'
  if (months < 12) return `${months} ${months === 1 ? 'mês' : 'meses'}`

  const years = Math.floor(months / 12)
  const rem = months % 12
  const yearPart = `${years} ${years === 1 ? 'ano' : 'anos'}`
  if (rem === 0) return yearPart
  return `${yearPart} e ${rem} ${rem === 1 ? 'mês' : 'meses'}`
}

/** "hoje" ou "amanhã" quando o instante cai nesses dias (fuso local); senão, vazio. */
export function dayHint(iso: string, now: Date = new Date()): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const diff = Math.round((startOf(date) - startOf(now)) / 86_400_000)
  if (diff === 0) return 'hoje'
  if (diff === 1) return 'amanhã'
  return ''
}

/** Primeira letra do nome, para o avatar/monograma da criança. */
export function initialOf(name: string): string {
  return name.trim().charAt(0).toUpperCase() || '?'
}
