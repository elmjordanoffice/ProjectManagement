import { apiUrl } from './config.native';
import { fileNameTo } from './disposition';
import { sendByRequest, type FormAnswer, type SendsForm } from './formRequest';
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

/**
 * Sends a form with files in the phone apps. It goes through React Native's own request, not `fetch`: that is Expo's, which doesn't
 * take a file by its place on the phone, and would read the whole of it into memory first.
 */
export async function postForm(path: string, form: FormData, how: SendsForm): Promise<FormAnswer> {
  // The session is in the head of it. The system's own cookies stay out.
  return sendByRequest(`${apiUrl()}${path}`, byTheirNames(form), { ...how, headers: { ...how.headers, ...(await signedInAs()) }, cookies: false });
}
