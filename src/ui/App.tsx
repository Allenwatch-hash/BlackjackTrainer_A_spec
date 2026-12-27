import { useCallback, useEffect, useRef, useState } from "react";
import { dealItem, drillItems, itemsById, type DrillItem } from "../game/items";
import { emptyProgress, grade, loadProgress, pickNext, saveProgress, type Progress } from "../game/progress";
import { answerLabel, getDecision, type Move } from "../game/strategy";
import type { Card } from "../game/shoe";
import CheatSheet from "./CheatSheet";
import ProgressPanel from "./ProgressPanel";
import { loadSound, playResult, saveSound } from "./sound";

const moveChoices: Move[] = ["hit", "stand", "double", "split", "surrender"];
// H, S, D, P, R are the letters lit on the buttons. A, Z, X and J, K, L, M, comma also work for one hand.
const moveKeys: Record<string, Move> = {
  h: "hit", s: "stand", d: "double", p: "split", r: "surrender",
  a: "hit", z: "split", x: "surrender",
  j: "hit", k: "stand", l: "double", m: "split", ",": "surrender",
};
const hotLetter: Record<Move, string> = { hit: "h", stand: "s", double: "d", split: "p", surrender: "r" };
export const AUTO_ADVANCE_MS = 450;
/** On a miss, the right button flashes this long before the chart opens. */
export const MISS_FLASH_MS = 700;
/** A tap this soon after the chart opens is leftover spamming, not a request to move on. */
export const MISS_GUARD_MS = 400;

function createQuestion(progress: Progress, lastId?: string) {
  const item: DrillItem = itemsById.get(pickNext(progress, Date.now(), Math.random, lastId))!;
  const { player, dealer } = dealItem(item);
  return { item, player, dealer, decision: getDecision(player, dealer), repeat: (progress.items[item.id]?.misses ?? 0) > 0 };
}

function createSession() {
  const progress = loadProgress();
  return { progress, question: createQuestion(progress), answer: null as Move | null };
}

function PlayingCard({ card, label }: { card: Card; label: string }) {
  const red = card.suit === "♥" || card.suit === "♦";
  return (
    <div aria-label={`${label} ${card.rank}${card.suit}`} className={`playing-card ${red ? "red-suit" : ""}`} role="img">
      <span>{card.rank}</span><span>{card.suit}</span>
    </div>
  );
}

function HotLabel({ text, letter }: { text: string; letter: string }) {
  const at = text.toLowerCase().indexOf(letter);
  return <>{text.slice(0, at)}<u className="hot">{text[at]}</u>{text.slice(at + 1)}</>;
}

export default function App() {
  const [session, setSession] = useState(createSession);
  const [panel, setPanel] = useState<"chart" | "progress" | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [sound, setSound] = useState(loadSound);
  const { progress, question, answer } = session;
  const { decision, item } = question;
  const correct = answer !== null && answer === decision.move;
  // Counts right answers this visit; each new value replays the glow.
  const [glow, setGlow] = useState(0);
  const wrong = answer !== null && !correct;
  const closePanel = useCallback(() => setPanel(null), []);

  const choose = useCallback((move: Move) => {
    // Played here, inside the tap or key press, because iPhones only allow sound from one.
    if (sound) playResult(move === decision.move);
    setSession((current) => {
      if (current.answer) return current;
      const isCorrect = move === current.question.decision.move;
      return { ...current, answer: move, progress: grade(current.progress, current.question.item.id, isCorrect, Date.now()) };
    });
  }, [sound, decision]);

  useEffect(() => {
    if (correct) setGlow((count) => count + 1);
    else if (answer) setGlow(0);
  }, [answer, correct]);

  const missedAt = useRef(0);
  const nextHand = useCallback(() => {
    setPanel(null);
    setSession((current) => ({
      progress: current.progress,
      question: createQuestion(current.progress, current.question.item.id),
      answer: null,
    }));
  }, []);

  // A miss flashes the right button, then opens the chart with the right square lit.
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    if (!wrong) return;
    const timer = window.setTimeout(() => {
      missedAt.current = Date.now();
      setRevealed(true);
      setPanel("chart");
    }, MISS_FLASH_MS);
    return () => {
      window.clearTimeout(timer);
      setRevealed(false);
    };
  }, [wrong]);

  const leaveMiss = useCallback(() => {
    if (revealed && Date.now() - missedAt.current >= MISS_GUARD_MS) nextHand();
  }, [revealed, nextHand]);

  // Save only after an answer, so merely opening the app never overwrites anything.
  useEffect(() => {
    if (progress.hands > 0) setSaveFailed(!saveProgress(progress));
  }, [progress]);

  useEffect(() => {
    if (!correct || panel) return;
    const timer = window.setTimeout(nextHand, AUTO_ADVANCE_MS);
    return () => window.clearTimeout(timer);
  }, [correct, panel, nextHand]);

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if (panel === "progress" || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const move = moveKeys[event.key.toLowerCase()];
      if (move && !answer && !panel) choose(move);
      // Only Space or Enter leaves a miss, so mashing move keys cannot skip past it.
      else if (wrong && (event.key === "Enter" || event.key === " ") && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault();
        leaveMiss();
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [panel, answer, wrong, choose, leaveMiss]);

  function reset() {
    const fresh = emptyProgress();
    saveProgress(fresh);
    setSession({ progress: fresh, question: createQuestion(fresh), answer: null });
  }

  // For a pair you should not split, mark both the pair square and the total you play instead.
  const asked = { section: item.section, row: item.row, dealer: item.dealer };
  const highlighted = wrong ? [asked, decision.cell] : undefined;

  return (
    <main className="app-shell">
      <header className="topbar">
        <a aria-label="Blackjack Trainer home" className="brand" href="./">
          <span aria-hidden="true" className="brand-mark">♠</span>
          <span>BLACKJACK <b>TRAINER</b></span>
        </a>
        <div className="top-actions">
          <button
            aria-label="Sound"
            aria-pressed={sound}
            className="text-button sound-button"
            onClick={() => {
              saveSound(!sound);
              setSound(!sound);
              if (!sound) playResult(true);
            }}
            type="button"
          >
            <svg aria-hidden="true" fill="none" height="20" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="20">
              <path d="M4 9h4l5-4v14l-5-4H4z" />
              <path d={sound ? "M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" : "M17 9.5l5 5M22 9.5l-5 5"} />
            </svg>
          </button>
          <button className="text-button" onClick={() => setPanel("chart")} type="button" aria-label="Open cheat sheet">Chart</button>
          <button className="text-button" onClick={() => setPanel("progress")} type="button">Progress</button>
        </div>
      </header>

      <div aria-label="Score" className="scoreboard">
        <div><span>Streak</span><strong>{progress.streak}</strong></div>
        <div><span>Accuracy</span><strong>{progress.hands ? `${Math.floor((progress.correct / progress.hands) * 100)}%` : "—"}</strong></div>
        <div><span>Squares seen</span><strong>{Object.keys(progress.items).length}<i>/{drillItems.length}</i></strong></div>
      </div>

      <section aria-label="Current hand" className="table-card" data-item={item.id}>
        <div className="hand-group">
          <span className="hand-label">DEALER SHOWS</span>
          <div className="cards"><PlayingCard card={question.dealer} label="Dealer upcard" /></div>
        </div>
        <div className="hand-group">
          <span className="hand-label">YOUR HAND</span>
          <div className="cards">
            {question.player.map((card, index) => <PlayingCard card={card} key={index} label="Player card" />)}
          </div>
        </div>
        <p className="repeat-label">{question.repeat ? "MISSED BEFORE" : "\u00a0"}</p>
      </section>

      <section aria-label="Your move" className="decision-area">
        <div aria-live="polite" className="verdict">
          {correct && <p className="verdict-correct" aria-label="Correct">✓</p>}
          {!answer && <p>What do you do?</p>}
        </div>
        {wrong && revealed ? (
          <div className="feedback-card" role="alert">
            <h2>Incorrect</h2>
            <p><strong>Correct move: {answerLabel(decision.move)}.</strong> {decision.reason}</p>
            <div className="feedback-actions">
              <button className="text-button" onClick={() => setPanel("chart")} type="button">See on chart</button>
              <button className="next-button" onClick={nextHand} type="button">Next hand →</button>
            </div>
          </div>
        ) : (
          <div className="move-grid">
            {moveChoices.map((move) => (
              <button aria-label={answerLabel(move)} className={`move-button move-${move}${correct && move === answer ? " is-correct" : ""}${wrong && move === decision.move ? " is-answer" : ""}`} disabled={answer !== null} key={move} onClick={() => choose(move)} type="button">
                <HotLabel letter={hotLetter[move]} text={answerLabel(move)} />
              </button>
            ))}
          </div>
        )}
        {saveFailed && <p className="save-warning">This browser is blocking storage, so progress isn't being saved.</p>}
      </section>

      {glow > 0 && <div aria-hidden="true" className="right-glow" key={glow} />}

      {panel === "chart" && (
        <CheatSheet
          highlighted={highlighted}
          miss={wrong ? { answer: answerLabel(decision.move), hand: `${item.section === "surrender" ? "surrender" : item.section} ${item.row} vs ${item.dealer}`, onNext: leaveMiss } : undefined}
          onClose={closePanel}
        />
      )}
      {panel === "progress" && <ProgressPanel onClose={closePanel} onReset={reset} progress={progress} />}
    </main>
  );
}
