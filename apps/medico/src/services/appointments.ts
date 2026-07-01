import { api } from './api'
import type { Appointment, ScheduleAppointmentInput } from '@/types/api'

export async function listAppointments(patientId: string): Promise<Appointment[]> {
  const { data } = await api.get<Appointment[]>(`/patients/${patientId}/appointments`)
  return data
}

export async function scheduleAppointment(
  patientId: string,
  input: ScheduleAppointmentInput,
): Promise<Appointment> {
  const { data } = await api.post<Appointment>(`/patients/${patientId}/appointments`, input)
  return data
}

function actionPath(patientId: string, appointmentId: string, action: string): string {
  return `/patients/${patientId}/appointments/${appointmentId}/${action}`
}

export async function confirmAppointment(
  patientId: string,
  appointmentId: string,
): Promise<Appointment> {
  const { data } = await api.post<Appointment>(actionPath(patientId, appointmentId, 'confirm'))
  return data
}

export async function cancelAppointment(
  patientId: string,
  appointmentId: string,
): Promise<Appointment> {
  const { data } = await api.post<Appointment>(actionPath(patientId, appointmentId, 'cancel'))
  return data
}

export async function completeAppointment(
  patientId: string,
  appointmentId: string,
): Promise<Appointment> {
  const { data } = await api.post<Appointment>(actionPath(patientId, appointmentId, 'complete'))
  return data
}

export async function rescheduleAppointment(
  patientId: string,
  appointmentId: string,
  scheduledAt: string,
): Promise<Appointment> {
  const { data } = await api.put<Appointment>(actionPath(patientId, appointmentId, 'reschedule'), {
    scheduledAt,
  })
  return data
}

export async function getAgenda(from: string, to: string): Promise<Appointment[]> {
  const { data } = await api.get<Appointment[]>('/agenda', { params: { from, to } })
  return data
}
