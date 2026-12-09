/** File name of the narration for a "look at" spot (`say:Title|Text`): short hash, so the same words share one recording. */
export function sayKey(title: string, body: string): string {
  let h = 5381;
  const s = `${title}|${body}`;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return `say-${h.toString(36)}`;
}
