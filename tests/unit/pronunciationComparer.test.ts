import { describe, expect, it } from 'vitest';
import { comparePronunciationTranscript } from '../../electron/learning/PronunciationComparer';

describe('Pronunciation Transcript Alignment', () => {
  it('detects matched, substituted, and missing words accurately and flags transcript basis', () => {
    const res = comparePronunciationTranscript({
      targetText: 'Thank you for helping me today',
      recognizedText: 'Tank you helping me',
      phoneticGuide: '/θæŋk juː fɔːr ˈhelpɪŋ miː təˈdeɪ/',
    });

    expect(res.noteIsTranscriptBased).toBe(true);
    expect(res.matchedCount).toBe(3); // you, helping, me
    expect(res.expectedCount).toBe(6);
    expect(res.wordMatchScore).toBe(50);
    expect(res.substitutedWords).toEqual([{ expected: 'thank', recognized: 'tank' }]);
    expect(res.missingWords).toEqual(['for', 'today']);
  });
});
