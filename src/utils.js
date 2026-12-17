export function formatDurationDetailed(ms) {
  const totalSeconds = Math.max(1, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const parts = [];
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0 || hours > 0) parts.push(`${minutes}min`);
  parts.push(`${seconds}s`);

  return parts.join(' ');
}

export function formatTimeAgo(date) {
  const now = new Date();
  const diffMs = Math.max(0, now.getTime() - date.getTime());

  let years = now.getFullYear() - date.getFullYear();
  let months = now.getMonth() - date.getMonth();
  let days = now.getDate() - date.getDate();

  if (days < 0) {
    months--;
    const prevMonthLastDay = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
    days += prevMonthLastDay;
  }
  if (months < 0) {
    years--;
    months += 12;
  }

  const parts = [];
  if (years > 0) parts.push(`${years} ${years > 1 ? 'ans' : 'an'}`);
  if (months > 0) parts.push(`${months} mois`);
  if (days > 0 && years === 0) parts.push(`${days} ${days > 1 ? 'jours' : 'jour'}`);

  if (parts.length === 0) {
    const totalMinutes = Math.floor(diffMs / 60000);
    const totalHours = Math.floor(totalMinutes / 60);
    if (totalHours > 0) {
      const remMin = totalMinutes % 60;
      return remMin > 0 ? `${totalHours}h et ${remMin}min` : `${totalHours}h`;
    }
    if (totalMinutes > 0) {
      return `${totalMinutes} min`;
    }
    return "moins d'une minute";
  }

  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} et ${parts[1]}`;
  return `${parts.slice(0, -1).join(', ')} et ${parts[parts.length - 1]}`;
}
