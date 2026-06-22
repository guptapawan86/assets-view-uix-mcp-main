/**
 * Copy text in UIX guest iframes. navigator.clipboard often fails when the
 * host header menu triggers onClick (document is not focused).
 */
export async function copyToClipboard(text) {
  if (!text) {
    throw new Error('Nothing to copy');
  }

  try {
    window.focus();
    await navigator.clipboard.writeText(text);
    return;
  } catch (clipboardError) {
    // Fall through to execCommand fallback
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  textarea.style.top = '0';
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();

  try {
    const copied = document.execCommand('copy');
    if (!copied) {
      throw new Error('execCommand copy returned false');
    }
  } finally {
    document.body.removeChild(textarea);
  }
}
