// Simple comment markup (FR-15.2): **bold**, `code` and bare http(s) links.
// Safe rendering builds DOM nodes, so any HTML in the text stays text.

const TOKEN = /(\*\*[^*\n]+\*\*|`[^`\n]+`|https?:\/\/[^\s<>"']+)/g;

export function renderMarkup(element, text) {
  element.replaceChildren();
  for (const part of text.split(TOKEN)) {
    if (!part) continue;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      const strong = document.createElement('strong');
      strong.textContent = part.slice(2, -2);
      element.append(strong);
    } else if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      const code = document.createElement('code');
      code.textContent = part.slice(1, -1);
      element.append(code);
    } else if (/^https?:\/\//.test(part)) {
      const link = document.createElement('a');
      link.href = part;
      link.textContent = part;
      link.rel = 'noopener noreferrer nofollow';
      link.target = '_blank';
      element.append(link);
    } else {
      element.append(document.createTextNode(part));
    }
  }
}

/**
 * [SEC-05a] Stored XSS: the "quick" version converts markup with regular
 * expressions and assigns the result to innerHTML, so HTML in a comment runs.
 */
export function renderMarkupUnsafe(element, text) {
  element.innerHTML = text
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`\n]+)`/g, '<code>$1</code>')
    .replace(/(https?:\/\/[^\s<>"']+)/g, '<a href="$1" target="_blank">$1</a>');
}
