/** Which fields each simple table has. Labels are what editors see. */
import {
  DEFAULT_LANG,
  FACILITY_CATEGORIES,
  LOCATION_TYPES,
  WEEKDAY_LABELS,
  type LocalizedText,
} from '@infodesk/shared';
import { Picto } from '../components/fields';
import { lookupLabel, type Resource, type Row } from './ResourcePage';

const hi = (v: unknown) => (v as LocalizedText | null)?.[DEFAULT_LANG] ?? '';
const yesNo = (v: unknown) => (v ? 'Yes' : 'No');
const named = (row: Row, key = 'name') => (
  <span className="flex items-center gap-2">
    <Picto name={row.pictogram as string} />
    {hi(row[key])}
  </span>
);

export const doctors: Resource = {
  title: 'Doctors',
  path: '/doctors',
  intro:
    'Doctors appear in the patient app. "Available today" = has an OPD day today and is not on leave.',
  defaults: { active: true, order: 0, schedules: [] },
  fields: [
    { name: 'name', label: 'Name', type: 'localized' },
    {
      name: 'specialization',
      label: 'Specialization (Hinglish, e.g. "Bachchon ke doctor")',
      type: 'localized',
    },
    { name: 'qualifications', label: 'Qualifications', type: 'text', help: 'e.g. MBBS, MD' },
    {
      name: 'departmentId',
      label: 'Department',
      type: 'select',
      lookup: 'departments',
      optional: true,
    },
    { name: 'locationId', label: 'OPD room', type: 'select', lookup: 'locations', optional: true },
    { name: 'schedules', label: 'OPD days and times', type: 'schedules' },
    { name: 'fee', label: 'Fee in ₹ (optional)', type: 'number' },
    { name: 'photo', label: 'Photo (optional)', type: 'image' },
    { name: 'active', label: 'Active (shown to patients)', type: 'checkbox' },
    { name: 'order', label: 'Sort order', type: 'number' },
  ],
  columns: [
    { label: 'Name', value: (r) => hi(r.name) },
    { label: 'Specialization', value: (r) => hi(r.specialization) },
    { label: 'Room', value: (r, l) => lookupLabel(l, 'locations', r.locationId) },
    {
      label: 'OPD days',
      value: (r) =>
        (r.schedules as { weekday: number; startTime: string; endTime: string }[])
          .map(
            (s) =>
              `${WEEKDAY_LABELS[s.weekday]?.[DEFAULT_LANG]?.slice(0, 3)} ${s.startTime}–${s.endTime}`,
          )
          .join(', '),
    },
    { label: 'Active', value: (r) => yesNo(r.active) },
  ],
};

export const leaves: Resource = {
  title: 'Doctor leave',
  path: '/leaves',
  intro:
    'A doctor on leave is shown as "Aaj chhutti pe" for every day in the range (both dates included).',
  defaults: {},
  fields: [
    { name: 'doctorId', label: 'Doctor', type: 'select', lookup: 'doctors' },
    { name: 'dateFrom', label: 'From', type: 'date' },
    { name: 'dateTo', label: 'To (inclusive)', type: 'date' },
    { name: 'note', label: 'Note (staff only)', type: 'text' },
  ],
  columns: [
    { label: 'Doctor', value: (r, l) => lookupLabel(l, 'doctors', r.doctorId) },
    { label: 'From', value: (r) => String(r.dateFrom).slice(0, 10) },
    { label: 'To', value: (r) => String(r.dateTo).slice(0, 10) },
    { label: 'Note', value: (r) => (r.note as string) ?? '' },
  ],
};

export const departments: Resource = {
  title: 'Departments',
  path: '/departments',
  defaults: { pictogram: 'doctor', order: 0 },
  fields: [
    {
      name: 'key',
      label: 'Key',
      type: 'text',
      help: 'Short id in lowercase, e.g. "pediatrics". Do not change once in use.',
    },
    { name: 'name', label: 'Name', type: 'localized' },
    { name: 'description', label: 'Description', type: 'localizedArea' },
    { name: 'pictogram', label: 'Pictogram', type: 'pictogram' },
    { name: 'locationId', label: 'OPD room', type: 'select', lookup: 'locations', optional: true },
    { name: 'order', label: 'Sort order', type: 'number' },
  ],
  columns: [
    { label: 'Name', value: (r) => named(r) },
    { label: 'Room', value: (r, l) => lookupLabel(l, 'locations', r.locationId) },
  ],
};

export const facilities: Resource = {
  title: 'Facilities',
  path: '/facilities',
  defaults: { category: 'help', pictogram: 'help_desk', order: 0 },
  fields: [
    {
      name: 'category',
      label: 'Category',
      type: 'select',
      options: FACILITY_CATEGORIES.map((c) => ({ value: c.key, label: c.label[DEFAULT_LANG] })),
    },
    { name: 'name', label: 'Name', type: 'localized' },
    { name: 'description', label: 'Description', type: 'localizedArea' },
    { name: 'timings', label: 'Timings', type: 'localized', help: 'e.g. "24 ghante khula"' },
    { name: 'contact', label: 'Phone (optional)', type: 'text' },
    { name: 'pictogram', label: 'Pictogram', type: 'pictogram' },
    {
      name: 'locationId',
      label: 'Room / place',
      type: 'select',
      lookup: 'locations',
      optional: true,
    },
    { name: 'order', label: 'Sort order', type: 'number' },
  ],
  columns: [
    { label: 'Name', value: (r) => named(r) },
    {
      label: 'Category',
      value: (r) =>
        FACILITY_CATEGORIES.find((c) => c.key === r.category)?.label[DEFAULT_LANG] ?? '',
    },
    { label: 'Room', value: (r, l) => lookupLabel(l, 'locations', r.locationId) },
  ],
};

export const notices: Resource = {
  title: 'Notices',
  path: '/notices',
  intro: 'Shown at the top of the patient home screen. Higher priority shows first.',
  defaults: { active: true, priority: 0 },
  fields: [
    { name: 'text', label: 'Text (Hinglish)', type: 'localizedArea' },
    { name: 'startsAt', label: 'Show from (optional)', type: 'datetime' },
    { name: 'endsAt', label: 'Show until (optional)', type: 'datetime' },
    { name: 'priority', label: 'Priority', type: 'number' },
    { name: 'active', label: 'Active', type: 'checkbox' },
  ],
  columns: [
    { label: 'Text', value: (r) => hi(r.text) },
    { label: 'Priority', value: (r) => String(r.priority) },
    { label: 'Active', value: (r) => yesNo(r.active) },
  ],
};

export const locations: Resource = {
  title: 'Rooms & places',
  path: '/locations',
  intro: 'Every room or place patients may look for. Place pins on the map in the Map editor.',
  defaults: { type: 'room', pictogram: 'opd', isPublic: true },
  fields: [
    { name: 'name', label: 'Name (as on the door sign)', type: 'localized' },
    { name: 'roomNumber', label: 'Room number', type: 'text' },
    { name: 'floorId', label: 'Floor', type: 'select', lookup: 'floors' },
    {
      name: 'type',
      label: 'Type',
      type: 'select',
      options: LOCATION_TYPES.map((t) => ({ value: t, label: t.replace('_', ' ') })),
    },
    { name: 'description', label: 'Description (Hinglish)', type: 'localized' },
    { name: 'pictogram', label: 'Pictogram', type: 'pictogram' },
    { name: 'photo', label: 'Photo (optional)', type: 'image' },
    { name: 'isPublic', label: 'Show to patients (untick for staff-only rooms)', type: 'checkbox' },
    {
      name: 'qrSlug',
      label: 'QR code id',
      type: 'text',
      help: 'Used in "you are here" QR codes, e.g. "room-22". Leave empty for no QR.',
    },
    { name: 'x', label: 'Map x (%)', type: 'number', help: 'Easier: use the Map editor.' },
    { name: 'y', label: 'Map y (%)', type: 'number' },
  ],
  columns: [
    { label: 'Room', value: (r) => (r.roomNumber as string) ?? '' },
    { label: 'Name', value: (r) => named(r) },
    { label: 'Floor', value: (r, l) => lookupLabel(l, 'floors', r.floorId) },
    { label: 'Patients see it', value: (r) => yesNo(r.isPublic) },
    { label: 'On map', value: (r) => yesNo(r.x !== null) },
  ],
};

export const floors: Resource = {
  title: 'Floors',
  path: '/floors',
  intro: 'Upload floor plans in the Map editor.',
  defaults: { level: 0 },
  fields: [
    { name: 'buildingId', label: 'Building', type: 'select', lookup: 'buildings' },
    { name: 'level', label: 'Level (0 = ground, 1 = first, -1 = basement)', type: 'number' },
    { name: 'label', label: 'Name', type: 'localized' },
    { name: 'shortLabel', label: 'Short name (e.g. G, 1)', type: 'text' },
  ],
  columns: [
    { label: 'Level', value: (r) => String(r.level) },
    { label: 'Name', value: (r) => hi(r.label) },
    { label: 'Plan', value: (r) => yesNo(r.mapImage) },
  ],
};

export const buildings: Resource = {
  title: 'Buildings',
  path: '/buildings',
  defaults: { order: 0 },
  fields: [
    { name: 'name', label: 'Name', type: 'localized' },
    { name: 'order', label: 'Sort order', type: 'number' },
  ],
  columns: [{ label: 'Name', value: (r) => hi(r.name) }],
};

export const users: Resource = {
  title: 'Users',
  path: '/users',
  intro: 'Editors manage content. Super admins also manage hospital settings and users.',
  defaults: { role: 'editor', active: true },
  fields: [
    { name: 'email', label: 'Email', type: 'text' },
    { name: 'name', label: 'Name', type: 'text' },
    {
      name: 'role',
      label: 'Role',
      type: 'select',
      options: [
        { value: 'editor', label: 'Editor' },
        { value: 'super_admin', label: 'Super admin' },
      ],
    },
    { name: 'active', label: 'Active', type: 'checkbox' },
    {
      name: 'password',
      label: 'Password',
      type: 'password',
      help: 'At least 10 characters. Leave empty to keep the current password.',
    },
  ],
  columns: [
    { label: 'Email', value: (r) => String(r.email) },
    { label: 'Role', value: (r) => (r.role === 'super_admin' ? 'Super admin' : 'Editor') },
    { label: 'Active', value: (r) => yesNo(r.active) },
  ],
};
