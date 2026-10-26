document.querySelectorAll('.who input').forEach((r) =>
  r.addEventListener('change', () => document.querySelector('.pin')?.focus()));
