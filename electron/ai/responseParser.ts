import { z } from 'zod';
import type { GrammarCorrectionDetail, TutorResponse } from '../../src/shared/types';

export const tutorGrammarErrorSchema = z.object({
  original: z.string().default(''),
  correction: z.string().default(''),
  category: z.string().default('Grammar'),
  explanation: z.string().default(''),
});

export const tutorVocabItemSchema = z.object({
  word: z.string().default(''),
  meaning: z.string().default(''),
  example: z.string().default(''),
});

export const tutorResponseSchema = z.object({
  reply: z.string().min(1),
  corrected_sentence: z.string().default(''),
  grammar_errors: z.array(tutorGrammarErrorSchema).default([]),
  new_vocabulary: z.array(tutorVocabItemSchema).default([]),
  encouragement: z.string().default('Good effort! Keep practicing.'),
  next_question: z.string().default(''),
  professional_upgrade: z.string().optional(),
});

export const grammarCorrectionSchema = z.object({
  originalSentence: z.string().min(1),
  correctedSentence: z.string().min(1),
  mistakeCategory: z.string().min(1).default('Grammar'),
  explanation: z.string().min(1),
  grammarRule: z.string().min(1),
  examples: z.tuple([z.string().min(1), z.string().min(1)]),
  practiceExercise: z.object({
    prompt: z.string().min(1),
    hint: z.string().default('Check verb tense and word order.'),
    expectedAnswer: z.string().min(1),
  }),
});

/**
 * Extracts a JSON object string from LLM text that may contain markdown code fences
 * or extra commentary around the JSON payload.
 */
export function extractJsonObjectString(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Strip ```json ... ``` fences if present
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  if (candidate.startsWith('{') && candidate.endsWith('}')) {
    return candidate;
  }

  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return candidate.slice(firstBrace, lastBrace + 1);
  }

  return null;
}

export function parseTutorResponse(
  rawText: string,
  userSentenceFallback = ''
): { data: TutorResponse; repaired: boolean } {
  const jsonText = extractJsonObjectString(rawText);

  if (jsonText) {
    try {
      const parsed = JSON.parse(jsonText) as Record<string, unknown>;
      const correctedSentence =
        typeof parsed.corrected_sentence === 'string'
          ? parsed.corrected_sentence.trim()
          : userSentenceFallback;

      const rawErrors = Array.isArray(parsed.grammar_errors) ? parsed.grammar_errors : [];
      const normalizedErrors = rawErrors.flatMap((entry) => {
        if (typeof entry === 'string' && entry.trim()) {
          return [
            {
              original: userSentenceFallback || entry.trim(),
              correction: correctedSentence || entry.trim(),
              category: 'Grammar Tip',
              explanation: entry.trim(),
            },
          ];
        }
        if (entry && typeof entry === 'object') {
          return [entry];
        }
        return [];
      });

      const rawVocab = Array.isArray(parsed.new_vocabulary) ? parsed.new_vocabulary : [];
      const normalizedVocab = rawVocab.flatMap((entry) => {
        if (typeof entry === 'string' && entry.trim()) {
          return [
            {
              word: entry.trim(),
              meaning: `Vocabulary word highlighted from conversation: "${entry.trim()}"`,
              example: correctedSentence || `Try using "${entry.trim()}" in a sentence.`,
            },
          ];
        }
        if (entry && typeof entry === 'object') {
          return [entry];
        }
        return [];
      });

      const normalized = {
        reply:
          typeof parsed.reply === 'string' && parsed.reply.trim()
            ? parsed.reply.trim()
            : typeof parsed.message === 'string' && parsed.message.trim()
              ? parsed.message.trim()
              : rawText.trim(),
        corrected_sentence: correctedSentence,
        grammar_errors: normalizedErrors,
        new_vocabulary: normalizedVocab,
        encouragement:
          typeof parsed.encouragement === 'string' && parsed.encouragement.trim()
            ? parsed.encouragement.trim()
            : 'Nice job speaking! Keep going.',
        next_question:
          typeof parsed.next_question === 'string' ? parsed.next_question.trim() : '',
        professional_upgrade:
          typeof parsed.professional_upgrade === 'string' && parsed.professional_upgrade.trim()
            ? parsed.professional_upgrade.trim()
            : undefined,
      };

      const validated = tutorResponseSchema.safeParse(normalized);
      if (validated.success) {
        return {
          data: {
            ...validated.data,
            grammar_errors: validated.data.grammar_errors.filter(
              (e) => e.original.trim() && e.correction.trim()
            ),
            new_vocabulary: validated.data.new_vocabulary.filter(
              (v) => v.word.trim() && v.meaning.trim()
            ),
          },
          repaired: false,
        };
      }
    } catch {
      // Fall through to graceful plain-text recovery
    }
  }

  // Graceful fallback when a small local model returns conversational plain text instead of JSON
  const cleanedText = rawText
    .replace(/```(?:json)?/gi, '')
    .replace(/```/g, '')
    .trim();

  const sentences = cleanedText.split(/(?<=[.!?])\s+/).filter(Boolean);
  const question = [...sentences].reverse().find((s) => s.endsWith('?')) ?? '';
  const reply = cleanedText || "Thank you for sharing! Could you tell me a little more about that?";

  return {
    data: {
      reply,
      corrected_sentence: userSentenceFallback,
      grammar_errors: [],
      new_vocabulary: [],
      encouragement: 'Good effort! Keep speaking naturally.',
      next_question: question,
    },
    repaired: true,
  };
}

export function parseGrammarCorrectionDetail(
  rawText: string,
  originalSentence: string
): { data: GrammarCorrectionDetail; repaired: boolean } {
  const jsonText = extractJsonObjectString(rawText);

  if (jsonText) {
    try {
      const parsed = JSON.parse(jsonText) as Record<string, unknown>;
      const examplesRaw = Array.isArray(parsed.examples)
        ? parsed.examples.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        : [];

      const corrected =
        typeof parsed.correctedSentence === 'string' && parsed.correctedSentence.trim()
          ? parsed.correctedSentence.trim()
          : typeof parsed.corrected_sentence === 'string' && parsed.corrected_sentence.trim()
            ? parsed.corrected_sentence.trim()
            : originalSentence;

      const candidate = {
        originalSentence,
        correctedSentence: corrected,
        mistakeCategory:
          typeof parsed.mistakeCategory === 'string' && parsed.mistakeCategory.trim()
            ? parsed.mistakeCategory.trim()
            : typeof parsed.category === 'string' && parsed.category.trim()
              ? parsed.category.trim()
              : 'Grammar Review',
        explanation:
          typeof parsed.explanation === 'string' && parsed.explanation.trim()
            ? parsed.explanation.trim()
            : 'Reviewed sentence structure and verb accuracy.',
        grammarRule:
          typeof parsed.grammarRule === 'string' && parsed.grammarRule.trim()
            ? parsed.grammarRule.trim()
            : 'Match the verb tense and subject-verb agreement with the intended meaning.',
        examples: [
          examplesRaw[0] ?? corrected,
          examplesRaw[1] ?? `Try using "${corrected}" in a daily sentence.`,
        ] as [string, string],
        practiceExercise: {
          prompt:
            typeof (parsed.practiceExercise as Record<string, unknown> | undefined)?.prompt ===
            'string'
              ? String((parsed.practiceExercise as Record<string, unknown>).prompt)
              : `Rewrite this sentence correctly: "${originalSentence}"`,
          hint:
            typeof (parsed.practiceExercise as Record<string, unknown> | undefined)?.hint ===
            'string'
              ? String((parsed.practiceExercise as Record<string, unknown>).hint)
              : 'Check verb tense, prepositions, and articles.',
          expectedAnswer:
            typeof (parsed.practiceExercise as Record<string, unknown> | undefined)
              ?.expectedAnswer === 'string'
              ? String((parsed.practiceExercise as Record<string, unknown>).expectedAnswer)
              : corrected,
        },
      };

      const validated = grammarCorrectionSchema.safeParse(candidate);
      if (validated.success) {
        return { data: validated.data, repaired: false };
      }
    } catch {
      // Fall through to graceful recovery
    }
  }

  return {
    data: {
      originalSentence,
      correctedSentence: originalSentence,
      mistakeCategory: 'General Feedback',
      explanation:
        rawText.trim() ||
        'Could not parse structured grammar output from the AI model. Try testing the sentence again.',
      grammarRule: 'Use clear subject-verb order and check time words for the right tense.',
      examples: [originalSentence, 'I practice speaking English every day.'],
      practiceExercise: {
        prompt: `Write a natural, corrected version of: "${originalSentence}"`,
        hint: 'Check verb tense, articles (a/an/the), and prepositions.',
        expectedAnswer: originalSentence,
      },
    },
    repaired: true,
  };
}
