/** Datas em português, no fuso do aparelho (o servidor envia ISO 8601 com o deslocamento). */

const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
const shortDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });
const fullDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
const monthYear = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const formatTime = (iso: string | Date) => time.format(new Date(iso));
export const formatRange = (start: string, end: string) => `${formatTime(start)} – ${formatTime(end)}`;
export const formatShortDate = (iso: string | Date) => shortDate.format(new Date(iso));
export const formatFullDate = (iso: string | Date) => fullDate.format(new Date(iso));
export const formatWeekday = (iso: string | Date) => cap(weekday.format(new Date(iso)));
export const formatMonth = (date: Date) => cap(monthYear.format(date));

/** AAAA-MM-DD no fuso do aparelho. */
export function dateKey(value: string | Date): string {
  const d = new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
}

/** Segunda-feira da semana. */
export function startOfWeek(d: Date): Date {
  const day = (d.getDay() + 6) % 7;
  return addDays(startOfDay(d), -day);
}

export function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export function endOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0);
}

export function relativeDay(iso: string): string {
  const key = dateKey(iso);
  const today = dateKey(new Date());
  if (key === today) return 'Hoje';
  if (key === dateKey(addDays(new Date(), 1))) return 'Amanhã';
  return formatWeekday(iso);
}

/** Data e hora locais no formato aceito pela API (AAAA-MM-DD HH:MM). */
export function toApiDateTime(d: Date): string {
  return `${dateKey(d)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function timeAgo(iso: string): string {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'ontem' : days < 7 ? `há ${days} dias` : formatFullDate(iso);
}
