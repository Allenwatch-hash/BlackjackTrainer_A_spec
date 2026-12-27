import { useState } from "react";
import { chartRows, dealerColumns, type ChartSection } from "../data/basicStrategy";
import { drillItems, itemsById } from "../game/items";
import { LEARNING_STEPS, type Progress } from "../game/progress";
import { useEscape } from "./useEscape";

const sectionTitles: Record<ChartSection, string> = { hard: "Hard", soft: "Soft", pairs: "Pairs", surrender: "Surrender" };

function status(progress: Progress, id: string): "new" | "learning" | "known" {
  const stat = progress.items[id];
  if (!stat) return "new";
  return stat.step <= LEARNING_STEPS ? "learning" : "known";
}

export default function ProgressPanel({ progress, onClose, onReset }: { progress: Progress; onClose: () => void; onReset: () => void }) {
  const [confirming, setConfirming] = useState(false);
  useEscape(onClose);
  const seen = Object.keys(progress.items).length;
  const missed = Object.entries(progress.items)
    .filter(([, stat]) => stat.misses > 0)
    .sort(([, a], [, b]) => a.step - b.step || b.misses - a.misses);

  return (
    <div className="overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section aria-label="Your progress" aria-modal="true" className="progress-panel" role="dialog">
        <div className="panel-heading">
          <h2>Progress</h2>
          <button aria-label="Close progress" className="icon-button" onClick={onClose} type="button">×</button>
        </div>
        <dl className="progress-totals">
          <div><dt>Hands</dt><dd>{progress.hands}</dd></div>
          <div><dt>Accuracy</dt><dd>{progress.hands ? `${Math.floor((progress.correct / progress.hands) * 100)}%` : "—"}</dd></div>
          <div><dt>Best streak</dt><dd>{progress.bestStreak}</dd></div>
          <div><dt>Squares seen</dt><dd>{seen}/{drillItems.length}</dd></div>
        </dl>

        <p className="map-key"><i className="map-new" /> Not seen <i className="map-learning" /> Learning <i className="map-known" /> Got it</p>
        {(["hard", "soft", "pairs", "surrender"] as const).map((section) => (
          <div className="map-block" key={section}>
            <h3>{sectionTitles[section]}</h3>
            <div aria-hidden="true" className="map-grid">
              <span />
              {dealerColumns.map((dealer) => <span key={dealer}>{dealer}</span>)}
              {chartRows[section].map((row) => [
                <span key={row}>{row}</span>,
                ...dealerColumns.map((dealer) => {
                  const id = `${section}:${row}:${dealer}`;
                  return <i className={itemsById.has(id) ? `map-${status(progress, id)}` : "map-none"} key={id} />;
                }),
              ])}
            </div>
          </div>
        ))}

        <h3>Missed hands</h3>
        {missed.length === 0 ? <p className="empty-note">No misses yet.</p> : (
          <ul className="missed-list">
            {missed.map(([id, stat]) => {
              const item = itemsById.get(id)!;
              return (
                <li key={id}>
                  <span>{sectionTitles[item.section]} {item.row} vs {item.dealer}</span>
                  <small>missed {stat.misses}× · {status(progress, id) === "known" ? "got it" : "learning"}</small>
                </li>
              );
            })}
          </ul>
        )}

        <p className="empty-note">Progress is saved on this device only.</p>
        <button
          className="text-button danger"
          onClick={() => {
            if (!confirming) return setConfirming(true);
            onReset();
            setConfirming(false);
          }}
          type="button"
        >
          {confirming ? "Tap again to erase everything" : "Reset progress"}
        </button>
      </section>
    </div>
  );
}
