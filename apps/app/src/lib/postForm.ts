import { request } from './request';

export interface FormAnswer {
  ok: boolean;
  /** What the answer holds, or null where it can't be read. */
  body: unknown;
}

/** Sends a form with files to the server. Throws where the server isn't reached. The phones' is `postForm.native.ts`. */
export async function postForm(path: string, form: FormData, { headers, signal }: { headers: Record<string, string>; signal?: AbortSignal }): Promise<FormAnswer> {
  const response = await request(path, { method: 'POST', body: form, headers, signal });
  return { ok: response.ok, body: await response.json().catch(() => null) };
}
