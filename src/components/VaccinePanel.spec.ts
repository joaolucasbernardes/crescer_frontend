import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { DoseStatusLine } from '@/types/api'
import VaccinePanel from './VaccinePanel.vue'

const doses: DoseStatusLine[] = [
  {
    vaccineCode: 'BCG',
    vaccineName: 'BCG',
    doseNumber: 1,
    dueDate: '2024-01-01',
    status: 'APPLIED',
    appliedOn: '2024-01-02',
  },
  {
    vaccineCode: 'PENTA',
    vaccineName: 'Pentavalente',
    doseNumber: 2,
    dueDate: '2024-04-30',
    status: 'SCHEDULED',
    appliedOn: null,
  },
  {
    vaccineCode: 'VIP',
    vaccineName: 'Poliomielite',
    doseNumber: 1,
    dueDate: '2024-03-01',
    status: 'DUE',
    appliedOn: null,
  },
  {
    vaccineCode: 'ROTA',
    vaccineName: 'Rotavírus',
    doseNumber: 1,
    dueDate: '2023-12-01',
    status: 'OVERDUE',
    appliedOn: null,
  },
]

describe('VaccinePanel', () => {
  it('traduz cada situação para o rótulo em português', () => {
    const wrapper = mount(VaccinePanel, { props: { doses } })
    const text = wrapper.text()
    expect(text).toContain('Aplicada')
    expect(text).toContain('Agendada')
    expect(text).toContain('A fazer')
    expect(text).toContain('Atrasada')
  })

  it('renderiza uma linha por dose', () => {
    const wrapper = mount(VaccinePanel, { props: { doses } })
    expect(wrapper.findAll('tbody tr')).toHaveLength(doses.length)
  })
})
