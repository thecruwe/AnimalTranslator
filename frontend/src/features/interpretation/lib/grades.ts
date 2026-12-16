import type { Candidate } from '../model/types';

/** Слова про опору на данные, а не про уверенность: «высокую уверенность» читают как вероятность. */
export const GRADES: Record<Candidate['grade'], string> = {
  high: 'хорошая опора на данные',
  medium: 'средняя опора на данные',
  low: 'слабая опора на данные',
};
