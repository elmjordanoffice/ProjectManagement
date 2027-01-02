export interface FormAnswer {
  ok: boolean;
  /** What the server answered with. */
  status: number;
  /** What the answer holds, or null where it can't be read. */
  body: unknown;
}

export interface SendsForm {
  headers: Record<string, string>;
  signal?: AbortSignal;
  /** How much of it has left, from 0 to 1. */
  onSent?: (part: number) => void;
}

const read = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

/**
 * Sends a form through the older kind of request, which `fetch` can't take the place of in two cases: it says how much has left,
 * and in the phone apps it takes a file by its place on the phone. `cookies`: the browser sends its own along.
 */
export const sendByRequest = (url: string, form: FormData, { headers, signal, onSent, cookies }: SendsForm & { cookies: boolean }): Promise<FormAnswer> =>
  new Promise((resolve, reject) => {
    const letGo = () => reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
    if (signal?.aborted) return letGo();
    const asks = new XMLHttpRequest();
    asks.open('POST', url);
    asks.withCredentials = cookies;
    for (const [name, value] of Object.entries(headers)) asks.setRequestHeader(name, value);
    if (onSent) {
      asks.upload.onprogress = ({ loaded, total }) => (total ? onSent(loaded / total) : undefined);
      asks.upload.onload = () => onSent(1);
    }
    asks.onload = () => resolve({ ok: asks.status >= 200 && asks.status < 300, status: asks.status, body: read(asks.responseText) });
    asks.onerror = asks.ontimeout = () => reject(new TypeError('Failed to fetch'));
    asks.onabort = letGo;
    signal?.addEventListener('abort', () => asks.abort());
    asks.send(form);
  });
