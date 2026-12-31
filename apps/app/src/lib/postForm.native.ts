import { apiUrl } from './config.native';
import { fileNameTo } from './disposition';
import type { FormAnswer } from './postForm';
import { signedInAs } from './safe.native';

interface Part {
  name?: string;
  fieldName: string;
  headers: Record<string, string>;
}

/** React Native would name a file by its percent-encoded name, which a server takes for the name itself: "محضر.pdf" would be kept as "%D9%85%D8%AD…". */
function byTheirNames(form: FormData): FormData {
  const own = form as unknown as { getParts: () => Part[] };
  const parts = own.getParts().map((part) => (part.name === undefined ? part : { ...part, headers: { ...part.headers, 'content-disposition': `form-data; name="${part.fieldName}"; filename="${fileNameTo(part.name)}"` } }));
  own.getParts = () => parts;
  return form;
}

const read = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

/**
 * Sends a form with files in the phone apps. It goes through React Native's own request, not `fetch`: that is Expo's, which doesn't
 * take a file by its place on the phone, and would read the whole of it into memory first.
 */
export async function postForm(path: string, form: FormData, { headers, signal }: { headers: Record<string, string>; signal?: AbortSignal }): Promise<FormAnswer> {
  const all = { ...headers, ...(await signedInAs()) };
  return new Promise((resolve, reject) => {
    const letGo = () => reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
    if (signal?.aborted) return letGo();
    const asks = new XMLHttpRequest();
    asks.open('POST', `${apiUrl()}${path}`);
    // The session is in the head of it. The system's own cookies stay out.
    asks.withCredentials = false;
    for (const [name, value] of Object.entries(all)) asks.setRequestHeader(name, value);
    asks.onload = () => resolve({ ok: asks.status >= 200 && asks.status < 300, body: read(asks.responseText) });
    asks.onerror = asks.ontimeout = () => reject(new TypeError('Failed to fetch'));
    asks.onabort = letGo;
    signal?.addEventListener('abort', () => asks.abort());
    asks.send(byTheirNames(form));
  });
}
