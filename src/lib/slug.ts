/**
 * Converts a string into a clean URL-friendly slug,
 * stripping diacritics and special characters.
 */
export function slugify(text: string): string {
  return text
    .toString()
    .normalize('NFD') // Normalize diacritics (e.g., ą, ć, ę -> a, c, e)
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '') // Remove invalid chars
    .replace(/[\s_-]+/g, '-') // Swap spaces and underscores for a single dash
    .replace(/^-+|-+$/g, ''); // Trim leading and trailing dashes
}

/**
 * Generates a unique, human-readable tournament public slug with random suffix.
 * e.g., "Piątkowy Cup" -> "piatkowy-cup-7x4m"
 */
export function generateTournamentSlug(name: string): string {
  const base = slugify(name) || 'tournament';
  // 5 chars random alphanumeric
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let randomSuffix = '';
  for (let i = 0; i < 5; i++) {
    randomSuffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `${base.slice(0, 40)}-${randomSuffix}`;
}
