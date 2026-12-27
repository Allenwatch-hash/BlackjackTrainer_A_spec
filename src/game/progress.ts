import { drillItems, itemsById } from "./items";

export interface ItemStat {
  seen: number;
  misses: number;
  step: number;
  /** Used while step < LEARNING_STEPS: come back once this many hands have been answered. */
  dueHand: number;
  /** Used after that: come back once this time (ms) has passed. */
  dueAt: number;
  lastHand: number;
}

export interface Progress {
  version: 1;
  hands: number;
  correct: number;
  streak: number;
  bestStreak: number;
  items: Record<string, ItemStat>;
}

const DAY = 24 * 60 * 60 * 1000;
const HAND_GAPS = [3, 10, 30];
const DAY_GAPS = [1, 3, 7, 14, 30];
export const LEARNING_STEPS = HAND_GAPS.length;
/** A square answered correctly on first sight skips ahead to the 3-day review. */
const FIRST_TRY_STEP = LEARNING_STEPS + 1;
const LAST_STEP = LEARNING_STEPS + DAY_GAPS.length - 1;
export const STORAGE_KEY = "bjt:progress:v1";

export const emptyProgress = (): Progress => ({ version: 1, hands: 0, correct: 0, streak: 0, bestStreak: 0, items: {} });

export function isDue(stat: ItemStat, hands: number, now: number): boolean {
  return stat.step < LEARNING_STEPS ? hands >= stat.dueHand : now >= stat.dueAt;
}

export function grade(progress: Progress, id: string, correct: boolean, now: number): Progress {
  const hands = progress.hands + 1;
  const old = progress.items[id];
  let step: number;
  if (!correct) step = 0;
  else if (!old) step = FIRST_TRY_STEP;
  // Practising a square before it is due does not move it up.
  else if (!isDue(old, progress.hands, now)) step = old.step;
  else step = Math.min(old.step + 1, LAST_STEP);

  const keepSchedule = correct && old !== undefined && step === old.step && !isDue(old, progress.hands, now);
  const stat: ItemStat = {
    seen: (old?.seen ?? 0) + 1,
    misses: (old?.misses ?? 0) + (correct ? 0 : 1),
    step,
    dueHand: keepSchedule ? old.dueHand : step < LEARNING_STEPS ? hands + HAND_GAPS[step] : 0,
    dueAt: keepSchedule ? old.dueAt : step < LEARNING_STEPS ? 0 : now + DAY_GAPS[step - LEARNING_STEPS] * DAY,
    lastHand: hands,
  };
  const streak = correct ? progress.streak + 1 : 0;
  return {
    version: 1,
    hands,
    correct: progress.correct + Number(correct),
    streak,
    bestStreak: Math.max(progress.bestStreak, streak),
    items: { ...progress.items, [id]: stat },
  };
}

/**
 * Order: missed squares that are due, then alternate between day reviews and new squares,
 * then whatever was practised longest ago.
 */
export function pickNext(progress: Progress, now: number, random: () => number = Math.random, lastId?: string): string {
  const { hands, items } = progress;
  const candidates = drillItems.map((item) => item.id).filter((id) => id !== lastId);
  const unseen = candidates.filter((id) => !items[id]);
  const due = candidates.filter((id) => items[id] && isDue(items[id], hands, now));

  const learning = due.filter((id) => items[id].step < LEARNING_STEPS);
  // With several misses queued, every third hand is still a new square so coverage never stalls.
  const unsettled = Object.values(items).filter((stat) => stat.step < LEARNING_STEPS).length;
  const newTurn = unseen.length > 0 && unsettled > 1 && hands % 3 === 0;
  if (learning.length && !newTurn) return learning.sort((a, b) => items[a].dueHand - items[b].dueHand)[0];

  const reviews = due.filter((id) => items[id].step >= LEARNING_STEPS).sort((a, b) => items[a].dueAt - items[b].dueAt);
  if (reviews.length && (!unseen.length || hands % 2 === 0)) return reviews[0];
  if (unseen.length) return unseen[Math.floor(random() * unseen.length)];

  const settled = candidates.filter((id) => items[id].step >= LEARNING_STEPS);
  return (settled.length ? settled : candidates).sort((a, b) => items[a].lastHand - items[b].lastHand)[0];
}

const isCount = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

export function parseProgress(text: string | null): Progress {
  try {
    const data = JSON.parse(text ?? "") as Progress;
    if (data.version !== 1 || ![data.hands, data.correct, data.streak, data.bestStreak].every(isCount)) return emptyProgress();
    const items = Object.fromEntries(
      Object.entries(data.items).filter(([id, stat]) =>
        itemsById.has(id) && [stat.seen, stat.misses, stat.step, stat.dueHand, stat.dueAt, stat.lastHand].every(isCount)),
    );
    return { ...data, items };
  } catch {
    return emptyProgress();
  }
}

export function loadProgress(): Progress {
  try {
    return parseProgress(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(progress: Progress): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}
