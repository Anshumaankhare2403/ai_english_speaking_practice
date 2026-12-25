import type { DifficultyTier } from '../../src/shared/types';

export interface SeedExercise {
  title: string;
  topic: string;
  difficulty: DifficultyTier;
  prompt: string;
  incorrectSentence: string;
  expectedSentence: string;
  grammarRule: string;
  explanation: string;
  examples: [string, string];
  hint: string;
}

export interface SeedVocabulary {
  word: string;
  meaning: string;
  synonyms: string[];
  antonyms: string[];
  exampleSentence: string;
  phonetic: string;
  category: string;
  difficulty: DifficultyTier;
}

export const STARTER_EXERCISES: SeedExercise[] = [
  {
    title: 'Past Tense Action Verbs',
    topic: 'Tenses',
    difficulty: 'beginner',
    prompt: 'Fix the verb tense for an action that happened yesterday.',
    incorrectSentence: 'I go to college yesterday.',
    expectedSentence: 'I went to college yesterday.',
    grammarRule: 'Use the simple past form (went) for finished actions with past time words like yesterday.',
    explanation: '"Yesterday" shows the action already finished in the past, so "go" must change to "went".',
    examples: ['I went to the market yesterday.', 'She went to her English class last Monday.'],
    hint: 'What is the past tense of "go"?',
  },
  {
    title: 'Subject-Verb Agreement (He/She/It)',
    topic: 'Subject-Verb Agreement',
    difficulty: 'beginner',
    prompt: 'Correct the present tense verb to match the singular subject.',
    incorrectSentence: 'She like to read books every evening.',
    expectedSentence: 'She likes to read books every evening.',
    grammarRule: 'In simple present tense, add -s or -es to the verb when the subject is he, she, or it.',
    explanation: '"She" is a third-person singular subject, so the verb needs an "-s": "likes".',
    examples: ['He works at a software company.', 'My sister plays the piano every day.'],
    hint: 'Add "-s" to the action verb after "she".',
  },
  {
    title: 'Using Articles: A vs. An',
    topic: 'Articles',
    difficulty: 'beginner',
    prompt: 'Fix the missing or wrong article before the noun.',
    incorrectSentence: 'He wants to become a engineer.',
    expectedSentence: 'He wants to become an engineer.',
    grammarRule: 'Use "an" before singular countable nouns that begin with a vowel sound (a, e, i, o, u).',
    explanation: '"Engineer" starts with a vowel sound, so we say "an engineer" instead of "a engineer".',
    examples: ['She bought an umbrella before the rain.', 'I ate an apple for breakfast.'],
    hint: 'Check the first sound of "engineer".',
  },
  {
    title: 'Prepositions of Time (At / On / In)',
    topic: 'Prepositions',
    difficulty: 'beginner',
    prompt: 'Choose the right preposition before a specific clock time.',
    incorrectSentence: 'My interview starts in 10:00 AM.',
    expectedSentence: 'My interview starts at 10:00 AM.',
    grammarRule: 'Use "at" for exact clock times, "on" for days/dates, and "in" for months/years.',
    explanation: 'Clock times like "10:00 AM" always take "at", not "in".',
    examples: ['The meeting begins at 9:30 AM.', 'We have a team call on Friday.'],
    hint: 'Use "at" before exact times.',
  },
  {
    title: 'Question Formation with Do/Does',
    topic: 'Question Formation',
    difficulty: 'beginner',
    prompt: 'Rewrite this statement as a grammatically correct question.',
    incorrectSentence: 'Where you live right now?',
    expectedSentence: 'Where do you live right now?',
    grammarRule: 'In simple present questions with "you", place the helping verb "do" before the subject.',
    explanation: 'English questions need the auxiliary verb "do" between "where" and "you".',
    examples: ['Where do you work?', 'What time do you wake up?'],
    hint: 'Add the helping verb "do" after "Where".',
  },
  {
    title: 'Pronouns After Prepositions',
    topic: 'Pronouns',
    difficulty: 'beginner',
    prompt: 'Use the correct object pronoun after a preposition.',
    incorrectSentence: 'Please send the notes to I.',
    expectedSentence: 'Please send the notes to me.',
    grammarRule: 'Use object pronouns (me, him, her, us, them) after verbs and prepositions like "to" or "for".',
    explanation: '"I" is a subject pronoun. After "to", we must use the object pronoun "me".',
    examples: ['Can you help me with this sentence?', 'She shared the slides with us.'],
    hint: 'Replace "I" with the object form.',
  },
  {
    title: 'Common Mistake: Discuss About',
    topic: 'Common English Mistakes',
    difficulty: 'intermediate',
    prompt: 'Remove the unnecessary preposition after the verb "discuss".',
    incorrectSentence: 'Let us discuss about the project timeline.',
    expectedSentence: 'Let us discuss the project timeline.',
    grammarRule: 'The verb "discuss" directly takes an object and does not need "about".',
    explanation: 'You can "talk about" a topic, but you directly "discuss" a topic without "about".',
    examples: ['We discussed the budget in today’s meeting.', 'Let us discuss your career goals.'],
    hint: 'Remove one extra preposition.',
  },
  {
    title: 'Present Perfect with Since vs. For',
    topic: 'Tenses',
    difficulty: 'intermediate',
    prompt: 'Correct the tense and time expression for an ongoing duration.',
    incorrectSentence: 'I am working here since two years.',
    expectedSentence: 'I have been working here for two years.',
    grammarRule: 'Use present perfect continuous with "for" + duration of time, and "since" + starting point.',
    explanation: 'Two years is a duration (use "for"), and ongoing time up to now uses "have been working".',
    examples: ['I have lived in Pune for three years.', 'She has been studying English since January.'],
    hint: 'Use "have been working" and "for".',
  },
  {
    title: 'Sentence Construction & Word Order',
    topic: 'Sentence Construction',
    difficulty: 'intermediate',
    prompt: 'Fix the indirect question word order.',
    incorrectSentence: 'Could you tell me where is the conference room?',
    expectedSentence: 'Could you tell me where the conference room is?',
    grammarRule: 'In indirect questions ("Could you tell me..."), use normal statement order: subject before verb.',
    explanation: 'After "Could you tell me where", put the subject "the conference room" before "is".',
    examples: ['Do you know what time the train arrives?', 'Can you tell me where the HR office is?'],
    hint: 'Move "is" to the end of the clause.',
  },
  {
    title: 'Conditional Precision in Interviews',
    topic: 'Sentence Correction',
    difficulty: 'advanced',
    prompt: 'Fix the second conditional structure for a hypothetical workplace scenario.',
    incorrectSentence: 'If I would have more time, I would automate the report.',
    expectedSentence: 'If I had more time, I would automate the report.',
    grammarRule: 'In second conditional sentences, use simple past in the "if" clause and "would + verb" in the main clause.',
    explanation: 'Avoid putting "would" inside the "if" clause; use simple past "had" instead.',
    examples: ['If we had clearer requirements, we would deliver faster.', 'If I led that team, I would schedule weekly demos.'],
    hint: 'Replace "would have" with simple past "had".',
  },
];

export const STARTER_VOCABULARY: SeedVocabulary[] = [
  {
    word: 'confident',
    meaning: 'Feeling sure about your abilities or qualities.',
    synonyms: ['assured', 'self-reliant', 'positive'],
    antonyms: ['nervous', 'uncertain', 'shy'],
    exampleSentence: 'I feel more confident when I practice speaking every morning.',
    phonetic: '/ˈkɒn.fɪ.dənt/',
    category: 'daily-life',
    difficulty: 'beginner',
  },
  {
    word: 'routine',
    meaning: 'The usual order and way you regularly do things each day.',
    synonyms: ['habit', 'schedule', 'pattern'],
    antonyms: ['disorder', 'exception'],
    exampleSentence: 'My morning routine includes reading and speaking English for 15 minutes.',
    phonetic: '/ruːˈtiːn/',
    category: 'daily-life',
    difficulty: 'beginner',
  },
  {
    word: 'polite',
    meaning: 'Showing good manners and respect toward other people.',
    synonyms: ['courteous', 'respectful', 'kind'],
    antonyms: ['rude', 'impolite'],
    exampleSentence: 'It is important to stay polite when asking a shopkeeper for help.',
    phonetic: '/pəˈlaɪt/',
    category: 'everyday',
    difficulty: 'beginner',
  },
  {
    word: 'attend',
    meaning: 'To be present at a class, meeting, or event.',
    synonyms: ['join', 'participate in', 'visit'],
    antonyms: ['miss', 'skip'],
    exampleSentence: 'I attend my communication skills workshop every Tuesday.',
    phonetic: '/əˈtend/',
    category: 'college-life',
    difficulty: 'beginner',
  },
  {
    word: 'recommend',
    meaning: 'To suggest something because you believe it is good or helpful.',
    synonyms: ['suggest', 'advise', 'propose'],
    antonyms: ['discourage', 'oppose'],
    exampleSentence: 'Could you recommend a simple English podcast for beginners?',
    phonetic: '/ˌrek.əˈmend/',
    category: 'travel',
    difficulty: 'beginner',
  },
  {
    word: 'collaborate',
    meaning: 'To work together with other people to complete a task or project.',
    synonyms: ['cooperate', 'partner', 'team up'],
    antonyms: ['compete', 'isolate'],
    exampleSentence: 'Our engineering and design teams collaborate closely during sprints.',
    phonetic: '/kəˈlæb.ə.reɪt/',
    category: 'workplace',
    difficulty: 'intermediate',
  },
  {
    word: 'clarify',
    meaning: 'To make an idea or statement easier to understand.',
    synonyms: ['explain', 'simplify', 'clear up'],
    antonyms: ['confuse', 'obscure'],
    exampleSentence: 'Could you please clarify the deadline for this assignment?',
    phonetic: '/ˈklær.ə.faɪ/',
    category: 'workplace',
    difficulty: 'intermediate',
  },
  {
    word: 'accomplish',
    meaning: 'To succeed in finishing something difficult or important.',
    synonyms: ['achieve', 'complete', 'fulfill'],
    antonyms: ['fail', 'abandon'],
    exampleSentence: 'I accomplished my weekly speaking goal by practicing every evening.',
    phonetic: '/əˈkʌm.plɪʃ/',
    category: 'interview',
    difficulty: 'intermediate',
  },
  {
    word: 'resilient',
    meaning: 'Able to recover quickly after facing challenges or setbacks.',
    synonyms: ['adaptable', 'strong', 'determined'],
    antonyms: ['fragile', 'easily discouraged'],
    exampleSentence: 'Staying resilient helped me improve after my first difficult interview.',
    phonetic: '/rɪˈzɪl.i.ənt/',
    category: 'interview',
    difficulty: 'advanced',
  },
  {
    word: 'articulate',
    meaning: 'Able to express thoughts and ideas clearly and effectively in speech.',
    synonyms: ['eloquent', 'clear', 'expressive'],
    antonyms: ['unclear', 'hesitant'],
    exampleSentence: 'Practicing structured answers helps you articulate your strengths clearly.',
    phonetic: '/ɑːrˈtɪk.jə.leɪt/',
    category: 'interview',
    difficulty: 'advanced',
  },
];

export interface PronunciationPromptItem {
  id: string;
  text: string;
  phonetic: string;
  focus: string;
  tip: string;
  difficulty: DifficultyTier;
}

export const PRONUNCIATION_PROMPTS: PronunciationPromptItem[] = [
  {
    id: 'pron-1',
    text: 'Thank you for helping me today',
    phonetic: '/θæŋk juː fɔːr ˈhelpɪŋ miː təˈdeɪ/',
    focus: 'Voiceless "th" (/θ/) sound',
    tip: 'Place the tip of your tongue gently between your upper and lower front teeth for "Thank" and blow air softly.',
    difficulty: 'beginner',
  },
  {
    id: 'pron-2',
    text: 'I would like a glass of water please',
    phonetic: '/aɪ wʊd laɪk ə ɡlæs ʌv ˈwɔːtər pliːz/',
    focus: '"W" lip rounding vs. "V" sound',
    tip: 'Round your lips like a small "o" for "would" and "water"; do not touch your bottom lip with your top teeth.',
    difficulty: 'beginner',
  },
  {
    id: 'pron-3',
    text: 'My name is Rahul and I am a student',
    phonetic: '/maɪ neɪm ɪz ... ænd aɪ æm ə ˈstjuːdənt/',
    focus: 'Clear word linking & consonant clusters',
    tip: 'Say "st-u-dent" smoothly without adding an extra vowel sound before "st".',
    difficulty: 'beginner',
  },
  {
    id: 'pron-4',
    text: 'She visits the library every Wednesday',
    phonetic: '/ʃiː ˈvɪzɪts ðə ˈlaɪbreri ˈevri ˈwenzdeɪ/',
    focus: 'Silent "d" in Wednesday & "v" vibration',
    tip: 'Gently press top teeth on your bottom lip for "visits", and pronounce Wednesday as "Wenz-day".',
    difficulty: 'intermediate',
  },
  {
    id: 'pron-5',
    text: 'We scheduled a meeting to discuss our schedule',
    phonetic: '/wiː ˈskedʒuːld ə ˈmiːtɪŋ tuː dɪˈskʌs ˈaʊər ˈskedʒuːl/',
    focus: 'Word stress & "sch" sound',
    tip: 'Keep the stress on the first syllable of "SCHE-dule" and the second syllable of "dis-CUSS".',
    difficulty: 'intermediate',
  },
  {
    id: 'pron-6',
    text: 'I thrive in collaborative and fast paced environments',
    phonetic: '/aɪ θraɪv ɪn kəˈlæbərətɪv ænd fæst peɪst ɪnˈvaɪrənmənts/',
    focus: 'Multi-syllable interview phrasing',
    tip: 'Stress the second syllable in "col-LAB-o-ra-tive" and "en-VI-ron-ments" for natural interview rhythm.',
    difficulty: 'advanced',
  },
];
