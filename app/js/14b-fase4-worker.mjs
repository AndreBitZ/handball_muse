// handball_muse 14b-fase4-worker.mjs - Worker da fase 4: calculos pesados
// fora da thread principal e longe do ecra de registo. So le o jogo que
// recebe por mensagem; nao guarda nada, nao fala com a Drive.
import { computeGameReading, aggregateGames } from "./14-fase4-core.mjs?v=v8.101.0";
self.onmessage = e => {
  const { id, kind, game, games } = e.data || {};
  try {
    const result = kind === "aggregate" ? aggregateGames(games || []) : computeGameReading(game);
    self.postMessage({ id, ok: true, result });
  } catch (err) {
    self.postMessage({ id, ok: false, error: String(err && err.message || err) });
  }
};
