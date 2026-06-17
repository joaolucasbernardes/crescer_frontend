import { afterEach, describe, expect, it } from 'vitest'
import { getRoles } from './tokens'

// Monta um JWT falso (header.payload.signature) com payload em base64url.
function fakeJwt(payload: object): string {
  const json = JSON.stringify(payload)
  const b64 = btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return `header.${b64}.signature`
}

describe('getRoles', () => {
  afterEach(() => localStorage.clear())

  it('lê o claim roles do access token', () => {
    localStorage.setItem('crescer.accessToken', fakeJwt({ roles: ['MEDICO', 'ADMIN'] }))
    expect(getRoles()).toEqual(['MEDICO', 'ADMIN'])
  })

  it('retorna vazio sem token', () => {
    expect(getRoles()).toEqual([])
  })

  it('retorna vazio para token malformado', () => {
    localStorage.setItem('crescer.accessToken', 'não-é-um-jwt')
    expect(getRoles()).toEqual([])
  })

  it('retorna vazio quando não há claim roles', () => {
    localStorage.setItem('crescer.accessToken', fakeJwt({ sub: '123' }))
    expect(getRoles()).toEqual([])
  })
})
