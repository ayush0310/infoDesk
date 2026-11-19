/**
 * Human-friendly Hinglish formatting for times, slots and rooms.
 */
import { parseTime } from './availability.js';
import type { LocalizedText } from './i18n.js';
import { t } from './i18n.js';

/** "09:30" → "subah 9:30", "14:00" → "dopahar 2 baje", "17:15" → "shaam 5:15". */
export function formatTime(hhmm: string): string {
  const minutes = parseTime(hhmm);
  const h24 = Math.floor(minutes / 60);
  const m = minutes % 60;
  const part =
    h24 < 4 ? 'raat' : h24 < 12 ? 'subah' : h24 < 16 ? 'dopahar' : h24 < 19 ? 'shaam' : 'raat';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return m === 0 ? `${part} ${h12} baje` : `${part} ${h12}:${String(m).padStart(2, '0')}`;
}

/** "subah 9 baje – dopahar 2 baje" */
export function formatSlot(slot: { startTime: string; endTime: string }): string {
  return `${formatTime(slot.startTime)} – ${formatTime(slot.endTime)}`;
}

/** "Kamra 22 · Ground floor (G)" (room number optional). */
export function formatPlace(
  loc: { roomNumber: string | null; floor: { label: LocalizedText } },
  lang?: string,
): string {
  const floor = t(loc.floor.label, lang);
  return loc.roomNumber ? `Kamra ${loc.roomNumber} · ${floor}` : floor;
}
