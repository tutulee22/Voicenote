/**
 * Conservative formatting only. This deliberately avoids paraphrasing,
 * deleting repetitions, or changing the speaker's vocabulary.
 */
export function cleanTranscript(value: string): string {
  return value
    .replace(/\s+/g, " ")
    .replace(/\s+([,.!?;:])/g, "$1")
    .replace(/([,.!?])(?=[A-Za-z])/g, "$1 ")
    .replace(/(^|[.!?]\s+)([a-z])/g, (_, prefix: string, letter: string) =>
      prefix + letter.toUpperCase()
    )
    .trim();
}

export function makeTitle(value: string): string {
  const words = cleanTranscript(value)
    .replace(/[.!?]+$/g, "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 7);
  if (!words.length) return "New note";
  const title = words.join(" ");
  return title.length > 56 ? title.slice(0, 53).trimEnd() + "…" : title;
}

export function formatNoteDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
