export type PhraseCategory =
  | 'Khen ngợi'
  | 'Động viên'
  | 'Tương tác lớp học'
  | 'AI tạo theo bài dạy'
  | 'Cá nhân tự thêm';

export interface Phrase {
  id: string;
  category: PhraseCategory;
  english: string;
  ipa: string;
  vietnamese: string;
  tip: string;
  subjectTag?: string;
}

export type TabId = 'toolkit' | 'coach' | 'games' | 'generator' | 'progress';

export type SpeechRate = 0.85 | 1.0;

export type GeminiModelId =
  | 'gemini-3-flash-preview'
  | 'gemini-3-pro-preview'
  | 'gemini-2.5-flash';

export type PipelineStepStatus = 'idle' | 'running' | 'success' | 'stopped_error';

export interface WordAnalysisItem {
  word: string;
  correct: boolean;
  tip: string;
}

export interface PronunciationEvaluation {
  score: number;
  stars: number;
  shortFeedback: string;
  wordAnalysis: WordAnalysisItem[];
  encouragement: string;
  modelUsed?: GeminiModelId;
}

export interface PronunciationHistoryItem {
  id: string;
  phraseId: string;
  phraseEnglish: string;
  score: number;
  stars: number;
  date: string; // YYYY-MM-DD
  timestamp: number;
  modelUsed?: string;
}

export interface ScenarioQuestion {
  id: string;
  situation: string;
  correctPhraseId: string;
  optionPhraseIds: string[];
  explanation: string;
}

export interface SubjectOption {
  id: string;
  icon: string;
  label: string;
}

export interface AppBackupData {
  version: number;
  exportedAt: string;
  savedIds: string[];
  customPhrases: Phrase[];
  stars: number;
  gameScore: number;
  masteredIds: string[];
  rewardedMasteredIds: string[];
  pronunciationHistory: PronunciationHistoryItem[];
  practiceDates: string[];
  bestBlitzScore: number;
  bestBlitzStreak: number;
}
