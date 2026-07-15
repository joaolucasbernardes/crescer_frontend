import { describe, expect, it } from 'vitest'
import { arrayBufferToBase64Url, base64UrlToUint8Array } from './push-codec'

describe('push-codec', () => {
  it('decodifica base64url sem padding em bytes', () => {
    // "DGv6ra1nlYgDCS1FRnbzlw" = salt de 16 bytes do vetor do RFC 8291
    const bytes = base64UrlToUint8Array('DGv6ra1nlYgDCS1FRnbzlw')
    expect(bytes).toHaveLength(16)
    expect(bytes[0]).toBe(0x0c)
    expect(bytes[15]).toBe(0x97)
  })

  it('decodifica os caracteres específicos do base64url (- e _)', () => {
    const bytes = base64UrlToUint8Array('-_8')
    expect(Array.from(bytes)).toEqual([0xfb, 0xff])
  })

  it('codifica ArrayBuffer em base64url sem padding', () => {
    const buffer = new Uint8Array([0xfb, 0xff]).buffer
    expect(arrayBufferToBase64Url(buffer)).toBe('-_8')
  })

  it('faz ida e volta sem perda', () => {
    const original = 'BTBZMqHH6r4Tts7J_aSIgg'
    const roundTrip = arrayBufferToBase64Url(base64UrlToUint8Array(original).buffer as ArrayBuffer)
    expect(roundTrip).toBe(original)
  })
})
