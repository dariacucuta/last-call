// Copies text to the clipboard.
// navigator.clipboard only works on https:// or localhost (and can be refused).
// When the app is opened on a phone through the laptop's IP (http://192.168...)
// it doesn't exist, so we fall back to the older
// "select a hidden textarea + copy" trick.
export async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // refused (e.g. no permission): try the old way below
    }
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand('copy');
  document.body.removeChild(textarea);
  if (!copied) throw new Error('Could not copy the list.');
}
