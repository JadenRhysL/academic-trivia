export type Tier = 1 | 2 | 3;
export type Format = 'multiple_choice' | 'free_text' | 'ordering' | 'numeric';

/** One question record, as stored in src/data/questions/*.json. */
export interface Question {
  id: string;
  field: string;
  subfield: string;
  tier: Tier;
  format: Format;
  prompt: string;
  /** The correct answer as shown to the player. For numeric questions, the number as text. */
  answer: string;
  /** multiple_choice: exactly 4 options, one of them equal to `answer`. */
  choices?: string[];
  /** free_text: every answer to accept, written naturally; matching normalizes case, accents and punctuation. */
  accepted?: string[];
  /** ordering: 3 to 5 items in the correct order. */
  items?: string[];
  /** numeric: allowed error as a fraction of the answer (0.05 = ±5%). */
  tolerance?: number;
  /** numeric: allowed error as an absolute amount. */
  toleranceAbs?: number;
  /** numeric: unit shown beside the input, e.g. "K" or "years". */
  unit?: string;
  explanation: string;
  source: string;
  url?: string;
  tags?: string[];
}

/** A question as served in a round: options already shuffled. */
export interface RoundQuestion {
  q: Question;
  /** multiple_choice: shuffled choices. */
  choices: string[];
  /** ordering: items in their shuffled starting order. */
  items: string[];
}

export interface AnswerResult {
  questionId: string;
  /** What the player gave, as text. null = skipped. */
  given: string | null;
  correct: boolean;
  points: number;
  streakBefore: number;
  /** The player marked a rejected free-text answer as correct. */
  overridden?: boolean;
}
