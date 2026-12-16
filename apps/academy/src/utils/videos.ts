/**
 * The videos a chapter shows for a page language: those in that language
 * (with the original, as the server returns them); failing that, the English
 * ones; failing that too, all of them (a video recorded in one language only,
 * often the course's original). Mirrors the fallback of `getVideosQuery`.
 */
export const videosForLanguage = <T extends { language: string }>(
  videos: readonly T[],
  language: string,
): T[] => {
  if (videos.some((v) => v.language === language)) {
    return [...videos];
  }
  const english = videos.filter((v) => v.language === 'en');
  return english.length > 0 ? english : [...videos];
};
