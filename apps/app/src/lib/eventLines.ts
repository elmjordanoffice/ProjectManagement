/**
 * Reads the server's events as their bytes arrive (the `text/event-stream` format), and says each once it is whole: its name, and
 * what came with it. The bytes may be cut anywhere, also within a letter, so only whole lines are turned into words: the end of
 * a line is never part of a letter.
 */
export function eventLines(say: (name: string, data: string) => void): (bytes: Uint8Array) => void {
  const words = new TextDecoder();
  let rest: number[] = [];
  let name = '';
  let data: string[] = [];

  const line = (text: string) => {
    if (text === '') {
      if (name || data.length) say(name || 'message', data.join('\n'));
      name = '';
      data = [];
      return;
    }
    const [, field, value] = /^([^:]*):? ?(.*)$/s.exec(text)!;
    if (field === 'event') name = value!;
    else if (field === 'data') data.push(value!);
    // Anything else, such as the server's word that it is still there, begins with a colon and says nothing to a page.
  };

  return (bytes) => {
    for (const byte of bytes) {
      if (byte !== 0x0a) {
        rest.push(byte);
        continue;
      }
      if (rest.at(-1) === 0x0d) rest.pop();
      const whole = words.decode(Uint8Array.from(rest));
      rest = [];
      line(whole);
    }
  };
}
