const LAST_WORDS = /\S+(\s+\S+){0,2}\s*$/;
const FADES = ["text-fg-secondary", "text-fg-tertiary", "text-fg-tertiary/60"];

function lastText(root: DocumentFragment): Text | undefined {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let last: Text | undefined;
  while (walker.nextNode()) {
    if (walker.currentNode.nodeValue?.trim()) last = walker.currentNode as Text;
  }
  return last;
}

/** Makes the last three words of an answer that broke off fade away, and ends them in "…". */
export function fadeEnding(html: string): string {
  const template = document.createElement("template");
  template.innerHTML = html;
  const text = lastText(template.content);
  const start = text?.data.search(LAST_WORDS);
  if (!text || start === undefined) return html;

  const words = text.data.slice(start).trim().split(/\s+/);
  const fading = words.map((word, index) => {
    const span = document.createElement("span");
    span.className = FADES[FADES.length - words.length + index];
    span.textContent = index === words.length - 1 ? `${word}…` : `${word} `;
    return span;
  });
  text.data = text.data.slice(0, start);
  text.after(...fading);
  return template.innerHTML;
}
