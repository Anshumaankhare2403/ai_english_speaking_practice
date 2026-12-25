import type {
  PronunciationComparisonResult,
  PronunciationWordResult,
} from '../../src/shared/types';

function tokenizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9'\s]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean);
}

/**
 * Aligns expected words and ASR-recognized words using dynamic programming
 * (edit distance on word tokens) so missing, substituted, and extra words are
 * identified transparently without inventing acoustic phoneme scores.
 */
export function comparePronunciationTranscript(params: {
  targetText: string;
  recognizedText: string;
  phoneticGuide: string;
}): PronunciationComparisonResult {
  const expected = tokenizeWords(params.targetText);
  const recognized = tokenizeWords(params.recognizedText);

  const m = expected.length;
  const n = recognized.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;

  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      if (expected[i - 1] === recognized[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1];
      } else {
        dp[i][j] =
          1 +
          Math.min(
            dp[i - 1][j - 1], // substitute
            dp[i - 1][j], // missing
            dp[i][j - 1] // extra
          );
      }
    }
  }

  const breakdown: PronunciationWordResult[] = [];
  const substitutedWords: Array<{ expected: string; recognized: string }> = [];
  const missingWords: string[] = [];
  const extraWords: string[] = [];

  let i = m;
  let j = n;
  let matchedCount = 0;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && expected[i - 1] === recognized[j - 1]) {
      breakdown.unshift({
        expected: expected[i - 1],
        recognized: recognized[j - 1],
        status: 'matched',
      });
      matchedCount += 1;
      i -= 1;
      j -= 1;
    } else if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
      breakdown.unshift({
        expected: expected[i - 1],
        recognized: recognized[j - 1],
        status: 'substituted',
      });
      substitutedWords.unshift({
        expected: expected[i - 1],
        recognized: recognized[j - 1],
      });
      i -= 1;
      j -= 1;
    } else if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
      breakdown.unshift({
        expected: expected[i - 1],
        recognized: null,
        status: 'missing',
      });
      missingWords.unshift(expected[i - 1]);
      i -= 1;
    } else if (j > 0) {
      breakdown.unshift({
        expected: '',
        recognized: recognized[j - 1],
        status: 'extra',
      });
      extraWords.unshift(recognized[j - 1]);
      j -= 1;
    }
  }

  const wordMatchScore =
    expected.length > 0 ? Number(((matchedCount / expected.length) * 100).toFixed(1)) : 0;

  let coachingNote = 'Great clarity! All expected words were recognized clearly.';
  if (expected.length === 0 || recognized.length === 0) {
    coachingNote =
      'No words were clearly transcribed. Check your microphone input and speak slightly closer and slower.';
  } else if (missingWords.length > 0 || substitutedWords.length > 0) {
    const tips: string[] = [];
    if (substitutedWords.length > 0) {
      tips.push(
        `Focus on pronouncing "${substitutedWords.map((s) => s.expected).join('", "')}" distinctly (heard as "${substitutedWords.map((s) => s.recognized).join('", "')}").`
      );
    }
    if (missingWords.length > 0) {
      tips.push(
        `Slow down slightly on "${missingWords.join('", "')}" so every word is clearly articulated.`
      );
    }
    coachingNote = tips.join(' ');
  }

  return {
    targetText: params.targetText,
    recognizedText: params.recognizedText,
    wordMatchScore,
    matchedCount,
    expectedCount: expected.length,
    substitutedWords,
    missingWords,
    extraWords,
    wordBreakdown: breakdown,
    phoneticGuide: params.phoneticGuide,
    coachingNote,
    noteIsTranscriptBased: true,
  };
}
