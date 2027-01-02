import { apiUrl } from './config';
import { sendByRequest, type FormAnswer, type SendsForm } from './formRequest';
import { request } from './request';

/** Sends a form with files to the server. Throws where the server isn't reached. The phones' is `postForm.native.ts`. */
export async function postForm(path: string, form: FormData, how: SendsForm): Promise<FormAnswer> {
  if (how.onSent) return sendByRequest(`${apiUrl()}${path}`, form, { ...how, cookies: true });
  const response = await request(path, { method: 'POST', body: form, headers: how.headers, signal: how.signal });
  return { ok: response.ok, status: response.status, body: await response.json().catch(() => null) };
}
