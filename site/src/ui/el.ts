/** Ayudantes mínimos para construir DOM sin frameworks. */

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function clear(node: Element): void {
  node.replaceChildren();
}

export function setText(node: Element, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}
