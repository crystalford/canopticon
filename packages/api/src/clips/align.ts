// Live captions trail the speech. On ParlVU the lag measured 3 to 7 seconds
// (2026-12-08, Question Period of 1 December: "Oral questions" spoken at
// 15436 s, captioned at 15440 s). Cut on caption times alone and a clip
// starts mid-sentence and its captions run late. So before cutting, the
// moment's audio is run through Whisper for word timings, each caption line
// is found among the spoken words, and the median gap is the lag to take off.
// The words on screen stay the official captions; only their timing moves.

export interface Word {
  word: string;
  start: number;
  end: number;
}

export const DEFAULT_LAG = 4.5;

const toks = (s: string) =>
  s
    .toLowerCase()
    .replace(/\[[^\]]*\]|\([^)]*\)/g, " ")
    .replace(/[^a-z0-9$% ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);

/** Seconds the captions trail the speech, from caption lines (in recording
 *  time) and Whisper's words (in seconds from `audioStart`). */
export function captionLag(
  cues: Array<{ t: number; text: string }>,
  words: Word[],
  audioStart: number,
): { lag: number; matches: number } {
  const spoken = words
    .map((w) => ({ tok: toks(w.word)[0] ?? "", t: audioStart + w.start }))
    .filter((w) => w.tok);
  const gaps: number[] = [];
  for (const c of cues) {
    const want = toks(c.text).slice(0, 3);
    if (want.length < 2) continue;
    // A run of the first words, spoken 0 to 12 seconds before the caption.
    for (let i = 0; i + want.length <= spoken.length; i++) {
      const first = spoken[i];
      if (!first) continue;
      const gap = c.t - first.t;
      if (gap < -0.5 || gap > 12) continue;
      let hit = 0;
      for (let k = 0; k < want.length; k++) if (spoken[i + k]?.tok === want[k]) hit++;
      if (
        hit >= Math.min(3, want.length) ||
        (want.length >= 3 && hit === 2 && spoken[i]?.tok === want[0])
      ) {
        gaps.push(gap);
        break;
      }
    }
  }
  if (gaps.length < 3) return { lag: DEFAULT_LAG, matches: gaps.length };
  gaps.sort((a, b) => a - b);
  const mid = Math.floor(gaps.length / 2);
  const lag =
    gaps.length % 2 ? (gaps[mid] ?? DEFAULT_LAG) : ((gaps[mid - 1] ?? 0) + (gaps[mid] ?? 0)) / 2;
  return { lag: Math.round(lag * 100) / 100, matches: gaps.length };
}
