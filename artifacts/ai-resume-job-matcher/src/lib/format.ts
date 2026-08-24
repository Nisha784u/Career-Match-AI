import { formatDistanceToNow, format, isValid, parseISO } from 'date-fns';

function toDate(value: string | Date): Date | null {
  const date = value instanceof Date ? value : parseISO(value);
  return isValid(date) ? date : null;
}

export function formatRelativeTime(value: string | Date): string {
  const date = toDate(value);
  if (!date) return '';
  return formatDistanceToNow(date, { addSuffix: true });
}

export function formatDate(value: string | Date, pattern = 'MMM d, yyyy'): string {
  const date = toDate(value);
  if (!date) return '';
  return format(date, pattern);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase();
}
