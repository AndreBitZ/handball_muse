# Etapa 2 pós-jogo — sincronização limpa iPad/Mac (v8.48.0)

Sem cortes ainda. Esta etapa separa quem escreve o quê entre os dois
aparelhos, para a etapa seguinte (cortes automáticos) não misturar eventos
com metadados de vídeo.

## Âmbito de escrita por papel

- **Ao vivo (iPad):** escreve jogos, eventos, atletas, treinos, meta,
  FAP e metadados pós-jogo.
- **Pós-jogo (Mac):** só devolve metadados pós-jogo (fragmento `posjogo`)
  e preferências (fragmento `meta`). Jogos, eventos, atletas, treinos,
  FAP, apagamentos (tombstones) e "a minha equipa" escritos no Mac
  bloqueiam a sincronização antes de gravar, com mensagem a dizer o que
  mudou. Derivados (`jogo.json`/`eventos.csv`) e ficheiro FAP separado
  também não são escritos pelo Mac.

A detecção usa a linha de base local: checksums dos fragmentos na última
sincronização deste aparelho (`knownFragmentChecksums`, só em
`driveConfig` local, válido só na mesma versão da app e revisão). Sem
linha de base válida (primeira sincronização ou upgrade), usa-se a
heurística de edições locais mais recentes que a cópia da Drive; cópia
local antiga é adopção, não edição.

Depois da fusão, o Mac fica com a cópia da Drive em tudo o que não é
pós-jogo/preferências, e o plano fragmentado reutiliza as entradas do
manifesto para todos os fragmentos fora do âmbito: o Mac nunca grava um
fragmento de jogo, mesmo numa migração de formato.

## Metadados pós-jogo (fragmento `posjogo`)

Contrato em `app/js/22-posjogo-sync.mjs` (módulo puro):

```json
{ "version": 1,
  "games": { "<gameId>": {
    "videoUrl": "https://www.youtube.com/watch?v=…",
    "videoOffsets": { "1": 12, "2": 2100 },
    "clips": { "<clipId>": { "id": "…", "gameId": "…", "eventId": "…",
      "startSeconds": 307, "endSeconds": 322, "label": "",
      "status": "proposto|confirmado|rejeitado",
      "updatedAt": "…", "updatedByRole": "postgame|live" } },
    "deletedClips": { "<clipId>": "<iso>" },
    "updatedAt": "…" } },
  "deletedGames": { "<gameId>": "<iso>" } }
```

- Fusão por ID de corte: o mesmo corte editado nos dois aparelhos fica
  uma vez, vence o `updatedAt` mais recente. Tombstone de corte/jogo
  apaga e não ressuscita a partir de cópia antiga.
- Link de vídeo e offsets saíram do fragmento do jogo: guardar vídeo no
  Mac não muda o fragmento do jogo nem os eventos. O legado
  `videoUrl`/`videoOffsets` dentro do jogo semeia os metadados uma vez
  (determinístico, segunda sincronização continua a 0 fragmentos) e
  depois os metadados mandam na leitura, espelhados no jogo só para a UI.
- Vídeo nunca vai para a Drive: link YouTube não listado é entrega,
  MP4 local fica no aparelho e a referência local (`videoLocal`) deixou
  de sincronizar. Links Drive/local são recusados como metadado.
- Espelho central leva `posjogo` + `posjogoChecksum` próprio; o checksum
  legacy da base não muda de fórmula. Manifestos antigos sem fragmento
  `posjogo` continuam legíveis (opcional na leitura, nunca duplicado).
- `current` (jogo aberto) saiu do fragmento `meta`: é navegação deste
  aparelho, consultar no Mac não muda fragmento nem rouba o jogo do iPad.

## Conflito e segunda sincronização

Mantém-se a etapa 1: último escritor no manifesto/espelho, conflito
visível com confirmação forte manual quando o outro aparelho gravou
entretanto e há alterações locais, backup forçado e leitura de volta.
Fusão de eventos por ID com tombstones não duplica; metadados fundem por
ID de corte. Sem alterações, a segunda sincronização escreve 0
fragmentos nos dois aparelhos e não reescreve manifesto nem espelho.

## Prova em simulação (teste-fragmentos, cenário R)

Dois aparelhos com Drive falsa: iPad regista evento offline, Mac grava
link/offsets e um corte futuro offline; iPad sincroniza primeiro, Mac
sincroniza depois com conflito visível e grava só o fragmento `posjogo`;
evento aparece uma vez nos dois, corte chega ao iPad, segunda
sincronização 0 fragmentos nos dois, e editar um evento no Mac bloqueia
sem gravar fragmentos.

## Limites honestos

- Actualizar os dois aparelhos antes de o Mac gravar vídeo: uma versão
  antiga no iPad não lê o fragmento `posjogo` e o link de vídeo deixa de
  aparecer lá até actualizar (eventos intactos).
- O âmbito é imposto na sincronização, não na edição: o Mac consegue
  editar localmente, mas a sincronização recusa devolver isso e diz o
  quê. Desfazer é manual.
- Drive não tem compare-and-swap: a janela final de concorrência é
  pequena mas não zero (guarda de revisão antes de gravar mantém-se).
- Cortes automáticos, exportação e timestamps no iPad são etapas
  seguintes; aqui só o contrato e a sincronização limpa.
