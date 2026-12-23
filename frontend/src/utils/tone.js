const TONES = ['good', 'info', 'warn', 'violet', 'bad'];

/** A category's colour. Categories without a chosen one get a steady colour from their name. */
export function toneOf(category) {
  if (!category) return 'info';
  if (category.color) return category.color;
  const sum = [...(category.name || '')].reduce((n, ch) => n + ch.charCodeAt(0), 0);
  return TONES[sum % TONES.length];
}
