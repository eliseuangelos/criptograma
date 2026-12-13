import { useEffect, useMemo, useRef, useState } from 'react';
import { ConfigPanel } from './components/ConfigPanel.tsx';
import { PuzzleBoard } from './components/PuzzleBoard.tsx';
import { countBank, loadBank, loadThemes } from './lib/bank.ts';
import { isSolved, progressOf } from './lib/game.ts';
import { generatePuzzle } from './lib/generator.ts';
import { buildUsage, clearHistory, loadHistory, recordPuzzle, saveHistory } from './lib/history.ts';
import { buildLayout } from './lib/layout.ts';
import { createSecureRng } from './lib/random.ts';
import { loadConfig, loadGame, saveConfig, saveGame } from './lib/storage.ts';
import type { SavedGame } from './lib/storage.ts';
import { PrintSheet } from './print/PrintSheet.tsx';
import { CATEGORY_IDS, CATEGORY_LABELS } from './types.ts';
import type { Bank, GeneratorConfig, Guesses, ThemeDef } from './types.ts';

interface Notice {
  text: string;
  id: number;
}

function compositionText(game: SavedGame): string {
  return CATEGORY_IDS.map((cat) => ({ cat, n: game.puzzle.words.filter((w) => w.entry.category === cat).length }))
    .filter((x) => x.n > 0)
    .map((x) => `${CATEGORY_LABELS[x.cat]}: ${x.n}`)
    .join(', ');
}

export default function App() {
  const [bank, setBank] = useState<Bank | null>(null);
  const [themes, setThemes] = useState<ThemeDef[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [config, setConfig] = useState<GeneratorConfig>(() => loadConfig());
  const [game, setGame] = useState<SavedGame | null>(() => loadGame());
  const [configOpen, setConfigOpen] = useState<boolean>(() => game === null);
  const [includeKey, setIncludeKey] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [historyCount, setHistoryCount] = useState<number>(() => loadHistory().puzzles.length);
  const shouldScroll = useRef(false);

  const showNotice = (text: string): void => setNotice({ text, id: Date.now() });

  // Carrega o banco de palavras (arquivos JSON do próprio repositório, caminhos relativos).
  useEffect(() => {
    let cancelled = false;
    const base = import.meta.env.BASE_URL;
    loadBank(base)
      .then((b) => {
        if (!cancelled) {
          setBank(b);
          setLoadError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : String(err));
      });
    loadThemes(base).then((t) => {
      if (!cancelled) setThemes(t);
    });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // Progresso salvo no LocalStorage.
  useEffect(() => {
    saveGame(game);
  }, [game]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 4500);
    return () => window.clearTimeout(t);
  }, [notice?.id]);

  const layout = useMemo(() => {
    if (!game) return null;
    try {
      return buildLayout(game.puzzle);
    } catch {
      return null;
    }
  }, [game?.puzzle]);

  useEffect(() => {
    if (shouldScroll.current && game) {
      shouldScroll.current = false;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      document.getElementById('puzzle')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }
  }, [game?.puzzle.id]);

  const handleGenerate = (): void => {
    if (!bank) return;
    const history = loadHistory();
    const result = generatePuzzle(config, bank, themes, buildUsage(history), createSecureRng());
    if (!result.ok) {
      showNotice(result.reason);
      return;
    }
    const nextHistory = recordPuzzle(
      history,
      result.puzzle.words.map((w) => w.entry.id),
    );
    saveHistory(nextHistory);
    setHistoryCount(nextHistory.puzzles.length);
    saveConfig(config);
    shouldScroll.current = true;
    setIncludeKey(false);
    setGame({ puzzle: result.puzzle, guesses: {} });
    setConfigOpen(false);
  };

  const setGuesses = (guesses: Guesses): void => setGame((g) => (g ? { ...g, guesses } : g));

  const handleClearAnswers = (): void => {
    if (!game || Object.keys(game.guesses).length === 0) return;
    if (window.confirm('Apagar todas as respostas deste passatempo?')) setGuesses({});
  };

  const handleClearHistory = (): void => {
    clearHistory();
    setHistoryCount(0);
    showNotice('Histórico limpo: todas as palavras voltam a poder ser sorteadas.');
  };

  const active = game && layout ? { game, layout } : null;
  const solved = active ? isSolved(active.game.guesses, active.layout.letterBySymbol) : false;
  const progress = active ? progressOf(active.game.guesses, active.layout.usedSymbols) : { filled: 0, total: 0 };
  const allFilled = progress.total > 0 && progress.filled === progress.total;
  const counts = bank ? countBank(bank) : null;
  const bankTotal = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : 0;

  return (
    <div className="app">
      <div className="screen-only">
        <header className="site-header">
          <h1>Criptograma</h1>
          <p>Desafio de palavras</p>
        </header>

        <details className="howto">
          <summary>Como jogar</summary>
          <p>
            Cada símbolo esconde uma letra, e o mesmo símbolo é sempre a mesma letra, nas palavras e na mensagem. Digite uma letra sob um
            símbolo e ela aparece em todos os lugares onde ele se repete. Use as dicas para descobrir as palavras.
          </p>
        </details>

        <ConfigPanel
          config={config}
          onChange={setConfig}
          onGenerate={handleGenerate}
          ready={bank !== null}
          open={configOpen}
          onOpenChange={setConfigOpen}
          counts={counts}
        />

        {loadError && (
          <div className="alert" role="alert">
            <p>Não foi possível carregar o banco de palavras. {loadError}</p>
            <button className="btn" type="button" onClick={() => setAttempt((n) => n + 1)}>
              Tentar de novo
            </button>
          </div>
        )}

        <main id="puzzle" className="puzzle">
          {active && (
            <>
              <div className="toolbar">
                <div className="progress" role="progressbar" aria-label="Progresso do criptograma" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.filled}>
                  <div className="progress-fill" style={{ width: `${progress.total ? (progress.filled / progress.total) * 100 : 0}%` }} />
                </div>
                <p className="progress-text">
                  {progress.filled} de {progress.total} símbolos preenchidos
                  <span className="composition">{compositionText(active.game)}</span>
                </p>
                <div className="toolbar-actions">
                  <button className="btn" type="button" onClick={handleClearAnswers}>
                    Limpar respostas
                  </button>
                  <label className="check">
                    <input type="checkbox" checked={includeKey} onChange={(e) => setIncludeKey(e.target.checked)} />
                    <span>Incluir gabarito em página separada</span>
                  </label>
                  <button className="btn btn-print" type="button" onClick={() => window.print()}>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
                      <path d="M7 8V3h10v5M7 17H4v-7h16v7h-3M7 14h10v7H7z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
                    </svg>
                    Imprimir
                  </button>
                </div>
              </div>

              {active.game.puzzle.notes.map((n) => (
                <p className="puzzle-note" key={n}>
                  {n}
                </p>
              ))}

              <PuzzleBoard layout={active.layout} guesses={active.game.guesses} onGuessesChange={setGuesses} onNotice={showNotice} />

              {solved && (
                <section className="done" role="status">
                  <h2>Criptograma decifrado</h2>
                  <p>Todas as letras estão corretas. Muito bem!</p>
                  {active.game.puzzle.message && <p className="done-message">{active.game.puzzle.message}</p>}
                </section>
              )}
              {!solved && allFilled && (
                <p className="almost" role="status">
                  Todos os símbolos já têm uma letra, mas ainda há respostas erradas. Revise com calma.
                </p>
              )}
            </>
          )}
        </main>

        <footer className="site-footer">
          <p>
            {bankTotal > 0 ? `${bankTotal} palavras no banco, de 4 a 8 letras. ` : ''}O histórico evita repetir palavras entre passatempos
            {historyCount > 0 ? ` (${historyCount} registrado${historyCount > 1 ? 's' : ''}).` : '.'}
          </p>
          <button className="link-btn" type="button" onClick={handleClearHistory} disabled={historyCount === 0}>
            Limpar histórico de palavras
          </button>
        </footer>
      </div>

      {active && <PrintSheet puzzle={active.game.puzzle} layout={active.layout} includeKey={includeKey} />}

      <div className="notice-region screen-only" role="status" aria-live="polite">
        {notice && <p className="notice">{notice.text}</p>}
      </div>
    </div>
  );
}
