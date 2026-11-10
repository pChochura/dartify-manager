/**
 * Safely copies text to the user's clipboard across secure (HTTPS) and non-secure (HTTP) browser contexts.
 * Returns true if the text was successfully copied, false otherwise.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  // 1. Try modern async Clipboard API if available in secure context
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function'
    ) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand if permission was denied or clipboard API failed
  }

  // 2. Legacy execCommand('copy') fallback for HTTP or unsupported environments
  try {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.left = '-999999px';
    textArea.style.top = '-999999px';
    textArea.setAttribute('readonly', '');
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    const successful = document.execCommand('copy');
    textArea.remove();
    return Boolean(successful);
  } catch {
    return false;
  }
}
