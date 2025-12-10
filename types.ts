
export interface UserProfile {
  name: string;
  age: number;
  avatarId: string;
  stars: number;
}

export enum AppScreen {
  ONBOARDING = 'ONBOARDING',
  HOME = 'HOME',
  MATH_MARKET = 'MATH_MARKET',
  MATH_RUNNER = 'MATH_RUNNER',
  AFFIRMATION_MIRROR = 'AFFIRMATION_MIRROR',
  WORD_GARDEN = 'WORD_GARDEN',
  CREATIVE_CORNER = 'CREATIVE_CORNER',
  DRUM_CIRCLE = 'DRUM_CIRCLE',
  PHONICS_POT = 'PHONICS_POT',
  BEAD_BUILDER = 'BEAD_BUILDER',
  CONSTELLATION_TRACER = 'CONSTELLATION_TRACER',
  BLOCK_BLAST = 'BLOCK_BLAST',
  PARENT_DASHBOARD = 'PARENT_DASHBOARD',
}

export interface ParentSettings {
  childName: string;
  childAge: number;
  voiceURI: string;
  notifications: boolean;
  backgroundMusic: boolean;
}

export interface MathProblem {
  narrative: string; // Context: "Grandma needs 5 sweet potatoes..."
  question: string;
  correctAnswer: number;
  options: number[];
  item: string;
  itemEmoji: string;
  explanation: string; // "First count the red yams..."
}

export interface Affirmation {
  text: string;
  emoji: string;
}

export interface WordRound {
  targetWord: string;
  distractors: string[];
  contextSentence: string;
  hint: string;
}

export interface RhymeChallenge {
  word: string;
  emoji: string;
  context: string; // "I see a cat..."
}

export interface RhymeResult {
  isRhyme: boolean;
  feedback: string; // "Great job! Hat rhymes with Cat!"
  score: number; // 0-100 confidence
}
