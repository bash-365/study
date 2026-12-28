import type { Question } from '../course/types';
import type { Given } from './store';

type Marked = Pick<Question, 'options' | 'accept' | 'anyCase'>;

const plain = (text: string, anyCase = false) => {
  const one = text.trim().replace(/\s+/g, ' ');
  return anyCase ? one.toLowerCase() : one;
};

export const rightOptions = (question: Marked) =>
  (question.options ?? []).flatMap((option, i) => (option.right ? [i] : []));

export function answered(question: Marked, given: Given | undefined): given is Given {
  if (given === undefined) return false;
  return typeof given === 'string'
    ? given.trim() !== ''
    : given.length === rightOptions(question).length;
}

export function isRight(question: Marked, given: Given | undefined): boolean {
  if (given === undefined) return false;
  if (typeof given === 'string')
    return (question.accept ?? []).some(
      (answer) => plain(answer, question.anyCase) === plain(given, question.anyCase)
    );
  const right = rightOptions(question);
  return given.length === right.length && right.every((i) => given.includes(i));
}

/** The order in which options are shown. It stays the same while the page is open. */
export function shuffled(count: number, random: () => number = Math.random): number[] {
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}

/** The order for a question: mixed, unless its text needs the order of the course. */
export const ordered = (
  question: { options?: unknown[]; keep?: true },
  random: () => number = Math.random
) =>
  question.keep
    ? (question.options ?? []).map((_, i) => i)
    : shuffled(question.options?.length ?? 0, random);

export const letter = (position: number) => String.fromCharCode(65 + position);
