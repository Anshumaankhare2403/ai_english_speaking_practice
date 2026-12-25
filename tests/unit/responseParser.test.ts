import { describe, expect, it } from 'vitest';
import {
  extractJsonObjectString,
  parseGrammarCorrectionDetail,
  parseTutorResponse,
} from '../../electron/ai/responseParser';

describe('AI Response Parsing & Schema Validation', () => {
  it('parses valid structured JSON tutor responses cleanly', () => {
    const raw = JSON.stringify({
      reply: "That's great! What did you do today?",
      corrected_sentence: 'I went to college today.',
      grammar_errors: [
        {
          original: 'I go college yesterday',
          correction: 'I went to college yesterday',
          category: 'Past tense',
          explanation: 'Yesterday refers to the past, so use went.',
        },
      ],
      new_vocabulary: [
        {
          word: 'Attended',
          meaning: 'Was present at an event or class',
          example: 'I attended my college classes.',
        },
      ],
      encouragement: 'Good attempt! Keep practicing.',
      next_question: 'Which subject did you study?',
    });

    const result = parseTutorResponse(raw, 'I go college yesterday');
    expect(result.repaired).toBe(false);
    expect(result.data.corrected_sentence).toBe('I went to college today.');
    expect(result.data.grammar_errors).toHaveLength(1);
    expect(result.data.new_vocabulary[0].word).toBe('Attended');
    expect(result.data.next_question).toBe('Which subject did you study?');
  });

  it('extracts JSON wrapped inside markdown fences and commentary', () => {
    const raw = `Sure! Here is your feedback:\n\`\`\`json\n{"reply":"Nice work!","corrected_sentence":"I am a student.","grammar_errors":[],"new_vocabulary":[],"encouragement":"Keep it up!","next_question":"What do you study?"}\n\`\`\``;

    const extracted = extractJsonObjectString(raw);
    expect(extracted).toContain('"reply":"Nice work!"');

    const parsed = parseTutorResponse(raw);
    expect(parsed.repaired).toBe(false);
    expect(parsed.data.next_question).toBe('What do you study?');
  });

  it('gracefully recovers from non-JSON conversational text without crashing', () => {
    const raw = 'Great job! Tell me about your family. Do you have any siblings?';
    const parsed = parseTutorResponse(raw, 'I have two brother.');
    expect(parsed.repaired).toBe(true);
    expect(parsed.data.reply).toContain('Great job!');
    expect(parsed.data.next_question).toBe('Do you have any siblings?');
    expect(parsed.data.corrected_sentence).toBe('I have two brother.');
  });

  it('normalizes string arrays emitted by compact 3B models into structured tutor objects', () => {
    const raw = JSON.stringify({
      reply: "Good try! You can say 'I went to college yesterday.'",
      corrected_sentence: 'I went to college yesterday.',
      grammar_errors: ["past tense 'go' should be 'went'"],
      new_vocabulary: ['attended'],
      encouragement: 'Keep practicing!',
      next_question: 'Which class did you like most?',
    });

    const parsed = parseTutorResponse(raw, 'I go college yesterday');
    expect(parsed.repaired).toBe(false);
    expect(parsed.data.grammar_errors).toHaveLength(1);
    expect(parsed.data.grammar_errors[0].explanation).toContain('went');
    expect(parsed.data.new_vocabulary).toHaveLength(1);
    expect(parsed.data.new_vocabulary[0].word).toBe('attended');
  });

  it('parses 7-field grammar correction breakdown and recovers gracefully on malformed output', () => {
    const valid = JSON.stringify({
      originalSentence: 'She go home.',
      correctedSentence: 'She goes home.',
      mistakeCategory: 'Subject-Verb Agreement',
      explanation: 'Singular subject "she" takes "goes" in simple present.',
      grammarRule: 'Add -es to go when the subject is he, she, or it.',
      examples: ['He goes to school early.', 'She goes for a walk daily.'],
      practiceExercise: {
        prompt: 'Fix: He go to work at 9 AM.',
        hint: 'Use the singular present form of go.',
        expectedAnswer: 'He goes to work at 9 AM.',
      },
    });

    const ok = parseGrammarCorrectionDetail(valid, 'She go home.');
    expect(ok.repaired).toBe(false);
    expect(ok.data.examples).toHaveLength(2);
    expect(ok.data.practiceExercise.expectedAnswer).toBe('He goes to work at 9 AM.');

    const malformed = parseGrammarCorrectionDetail('not json at all', 'She go home.');
    expect(malformed.repaired).toBe(true);
    expect(malformed.data.originalSentence).toBe('She go home.');
    expect(malformed.data.examples).toHaveLength(2);
  });
});
