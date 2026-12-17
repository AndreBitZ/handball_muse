# Armazenamento local — etapa 7 (v8.11.0)

- IndexedDB por entidades (`games`, `events`, `athletes`, `trainings`, `meta`,
  `kv/fap`) é a fonte principal de arranque.
- O arranque lê meta, jogos, eventos e atletas antes do primeiro ecrã;
  FAP e treinos carregam depois (idle) ou antes de consulta/sincronização.
- Cada toque grava emergência pequena em localStorage (definições + jogo
  activo) e agenda escrita incremental IndexedDB só das entidades afectadas.
  Toques rápidos são coalescidos sem perder o último evento.
- localStorage não guarda a store integral. Backups integrais locais vão
  para IndexedDB `kv`; a cópia integral antiga em `kv/store` fica intacta
  como rollback de migração e não é reescrita por toque.
- Migração: fonte legada completa é escrita em entidades, contagens de
  jogos/eventos são verificadas e só depois localStorage passa a emergência.
  Se a emergência tiver revisão maior que IndexedDB, o jogo activo dela
  vence no arranque e é regravado.
- Quota: `navigator.storage.estimate()` avisa aos 80%/20 MB livres e
  crítico aos 90%/5 MB livres. Em `QuotaExceededError`, caches opcionais
  (agregados, fragmentos, tracking local, fotos) são limpas e a escrita é
  repetida uma vez; se continuar a falhar, o evento fica em memória e na
  emergência local, com aviso visível.
- Medição simulada: `node scripts/medir_armazenamento.mjs`.
  Base actual simulada: integral 755.530 bytes vs incremental 44.538 (5,9%).
  Base grande: integral 6.644.768 bytes vs incremental 46.384 (0,7%).
- Limite: sem IndexedDB, só o jogo activo sobrevive em emergência local;
  a base completa continua dependente de Drive/exportação nesse browser.
