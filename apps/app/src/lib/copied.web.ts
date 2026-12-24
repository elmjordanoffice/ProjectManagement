/** `copied` in a browser. The library's own way says that it copied whatever the browser answered, so it isn't used here. */
export async function copied(words: string | Promise<string>): Promise<boolean> {
  if (typeof words === 'string') return write(words);
  const held = promised(words);
  const text = await words;
  // A browser that can't be promised words still copies for some seconds after the press.
  return (await held) || write(text);
}

/** Asks in the press, with words that are still to come: the browser waits for them. */
function promised(words: Promise<string>): Promise<boolean> {
  const coming = words.then((text) => new Blob([text], { type: 'text/plain' }));
  // Where the words don't come, whoever asked for them is told by their own promise.
  coming.catch(() => undefined);
  try {
    return navigator.clipboard.write([new ClipboardItem({ 'text/plain': coming })]).then(
      () => true,
      () => false,
    );
  } catch {
    // It has no such clipboard, or takes only words that are there.
    return Promise.resolve(false);
  }
}

async function write(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return byField(text);
  }
}

/** The old way, from a field that is there for a moment. The keyboard goes back to where it was. */
function byField(text: string): boolean {
  const at = document.activeElement;
  const field = document.createElement('textarea');
  field.value = text;
  field.readOnly = true;
  field.setAttribute('aria-hidden', 'true');
  Object.assign(field.style, { position: 'fixed', top: '0', opacity: '0' } satisfies Partial<CSSStyleDeclaration>);
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
    if (at instanceof HTMLElement) at.focus({ preventScroll: true });
  }
}
