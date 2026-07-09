// Máscaras de entrada para documentos e telefone (pt-BR). O valor guardado já sai formatado —
// é assim que aparece no recibo — e reflui conforme o usuário digita.

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '')
}

// Aplica um padrão onde '#' é um dígito; para de inserir separadores quando os dígitos acabam,
// para não deixar pontuação "sobrando" enquanto o campo ainda está sendo preenchido.
function applyPattern(digits: string, pattern: string): string {
  let out = ''
  let i = 0
  for (const ch of pattern) {
    if (i >= digits.length) break
    if (ch === '#') {
      out += digits[i]
      i++
    } else {
      out += ch
    }
  }
  return out
}

/** 000.000.000-00 */
export function maskCpf(value: string): string {
  return applyPattern(onlyDigits(value).slice(0, 11), '###.###.###-##')
}

/** 00.000.000/0000-00 */
export function maskCnpj(value: string): string {
  return applyPattern(onlyDigits(value).slice(0, 14), '##.###.###/####-##')
}

/** (00) 0000-0000 (fixo) ou (00) 00000-0000 (celular). */
export function maskPhone(value: string): string {
  const d = onlyDigits(value).slice(0, 11)
  return applyPattern(d, d.length > 10 ? '(##) #####-####' : '(##) ####-####')
}
