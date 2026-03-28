export const fmt = {
  currency: (n) =>
    new Intl.NumberFormat('pt-MZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n ?? 0) + ' MZN',
  date: (d) => (d ? new Date(d).toLocaleDateString('pt-MZ') : '—'),
  time: (d) => (d ? new Date(d).toLocaleTimeString('pt-MZ', { hour: '2-digit', minute: '2-digit' }) : '—'),
  datetime: (d) => (d ? `${fmt.date(d)} ${fmt.time(d)}` : '—'),
  number: (n) => (n ?? 0).toString(),
};
