import {
  getDoctorAvailability,
  parseTime,
  zonedToday,
  type DoctorDto,
  type DoctorsResponse,
  type LocalizedText,
} from '@infodesk/shared';
import { now } from '../clock.js';
import { prisma } from '../db.js';
import type { Hospital } from '../generated/prisma/client.js';
import { mediaUrl } from '../storage/index.js';
import { toLocationDto, toSlotDto, withFloor } from './dto.js';

export interface DoctorQuery {
  availableToday?: boolean;
  departmentKey?: string;
}

/** Active doctors with today's availability, computed in the hospital's timezone. */
export async function listDoctors(
  hospital: Hospital,
  q: DoctorQuery = {},
): Promise<DoctorsResponse> {
  const today = zonedToday(now(), hospital.timezone);
  const rows = await prisma.doctor.findMany({
    where: {
      hospitalId: hospital.id,
      active: true,
      ...(q.departmentKey ? { department: { key: q.departmentKey } } : {}),
    },
    include: {
      department: true,
      location: { include: withFloor },
      schedules: { include: { location: { include: withFloor } } },
      leaves: true,
    },
    orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
  });

  const byTime = (a: { weekday: number; startTime: string }, b: typeof a) =>
    a.weekday - b.weekday || parseTime(a.startTime) - parseTime(b.startTime);

  const doctors: DoctorDto[] = rows.map((d) => {
    const availability = getDoctorAvailability(d, today);
    return {
      id: d.id,
      name: d.name as LocalizedText,
      photoUrl: mediaUrl(d.photo),
      specialization: d.specialization as LocalizedText,
      qualifications: d.qualifications,
      fee: d.fee,
      department: d.department
        ? { id: d.department.id, key: d.department.key, name: d.department.name as LocalizedText }
        : null,
      location: toLocationDto(d.location),
      status: availability.status,
      availableToday: availability.availableToday,
      todaySlots: availability.todaySlots.map((s) => toSlotDto(s, d.location)),
      weeklySchedule: [...d.schedules].sort(byTime).map((s) => toSlotDto(s, d.location)),
    };
  });

  return {
    today: { date: today.date, weekday: today.weekday },
    doctors: q.availableToday ? doctors.filter((d) => d.availableToday) : doctors,
  };
}
