import * as Clipboard from 'expo-clipboard';

/**
 * Copies words, and answers whether they were copied. Words on their way from the server are given as they are asked for,
 * in the press itself, and never waited for first: Safari lets a page copy only then. Where they don't come, it fails as
 * they did.
 */
export async function copied(words: string | Promise<string>): Promise<boolean> {
  const text = await words;
  return Clipboard.setStringAsync(text).catch(() => false);
}
