// Use the same keys when building the recording list and when looking up a line.
export function voiceKey(text: string): string {
  return text.replace(/[^a-zA-Z0-9\u3400-\u9fff]/g, '');
}
