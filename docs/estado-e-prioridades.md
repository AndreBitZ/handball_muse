# Estado e prioridades — v8.71.0

Actualizado após correcção residual da auditoria das etapas 1–10, em 21 dez 2026. O histórico v8.24.0 abaixo fica como registo. Pacote seguro antes do
jogo de sábado: sem mudar botões, ordem ou lógica de registo ao vivo, sem
remover espelho central, sem rodar API key sem decisão do André e sem
activar extras opcionais.

## Fechado nesta versão

- Actualização: imports internos versionados, vigilante clássico fora do
  grafo de módulos, sonda HTML `no-store` ao retomar/focar/voltar online,
  nunca recarrega com jogo activo e nunca toca localStorage/IndexedDB.
- Feedback: `alert()` eliminado da app; mensagens em toast não bloqueante
  com texto via `textContent`. Confirmações fora do registo crítico
  (cascas vazias, TESTE, atleta, treino, vídeo, tracking, reconciliação,
  avaliação defensiva e saída de emergência) passam a diálogo na app,
  mantendo dupla confirmação onde já existia.
- Confirmacões mantidas nativas por segurança operacional antes de sábado:
  terminar/apagar jogo real, apagar/editar evento, restaurar backup,
  primeira sincronização Drive e apagar credenciais guardadas.
- XSS prioritário: nomes de equipa/jogadora, datalists, preview de criação
  e snapshot pré-jogo escapados. `innerHTML` continua a existir para
  templates internos; dados importados devem entrar escapados ou por
  `textContent`.
- Retenção: backups 14 recentes + 1/mês/12 meses, lixo recuperável.
  Fragmentos órfãos têm plano dry-run `orphanRetentionPlan`: referenciados
  pelo manifesto ficam sempre; candidatos só órfãos com mais de 90 dias;
  nada é apagado sem aprovação explícita.

## Continua dependente de prova/decisão

- André confirmar rodapé v8.24.0 (JS) e jogo TESTE completo no aparelho.
- Rotação da API key exposta: só quando André disser.
- Fotos Sub18: preferência guardada pode estar ligada; decisão consciente.
- Espelho central: remover só após mais provas delta em jogo real.
- Tracking: POC com vídeo real a seguir a bola; sem passar, não entra.
- xG: refit apenas Janeiro/Março, com aprovação antes de aplicar.
- Refactor grande de módulos/CSS histórico: depois do fim de semana,
  cirúrgico e com testes de comportamento idêntico.

## Prioridade 6 da auditoria (v8.65.0)

Limpeza pós-jogo ao apagar atleta/jogo, preservação de schema futuro em
aparelho antigo, módulos pós-jogo lazy fora do arranque/prefetch do iPad
e login sem bloqueio para jogo preparado com ambos plantéis prontos.
Prova em código/testes; confirmação no iPad/Mac continua pendente.


## Prioridade 10 e resíduos das etapas 1–10 (v8.68.0)

Fingerprint de inspecção ligado a papel/aparelho/credenciais e a contagens
FAP/pós-jogo/treinos; encolhimento e leitura de volta de derivados/FAP;
barreira de credenciais profunda e por texto; login com focus trap/inert e
impressão bloqueada; cortes com fora/poste, faltas sofridas e time-outs,
confiança/sete por situação e posses da mesma verdade estatística; revisão
com padrões deduplicados e mínimo de amostras; consulta/exportação por lance
único; listas fundidas por corte; revisão paginada e secções colapsadas por
papel. Prova em código/testes simulados; iPad/Mac/Safari/Drive/YouTube/MP4/
Nvidia/tracking reais continuam por provar.


## Resíduos finais da auditoria etapas 1–10 (v8.71.0)

A v8.68.0 não fechava todos os resíduos. A v8.71.0 corrige identidade do
MP4 local antes de substituir referência e durante exportação/análise/
Nvidia/tracking; verificação de exportação sem áudio/frames tautológicos;
cancelamento/progresso; intervalo efectivo e seek verificado na análise;
bytes reais do payload Nvidia e avaliações obsoletas fora da comparação;
trocas de tracking contadas antes do corte top-40 e duração efectiva no
veredicto. Segurança: papel/credenciais/folder invalidam confiança, token
ligado ao Client ID, aparelho sem papel não cria jogo novo, barreira de
credenciais nos choke points de escrita/leitura Drive, fragmentos lidos de
volta antes do manifesto, leitura de volta central/backup completa,
encolhimento pós-fusão inesperado bloqueia automático e exige dupla
confirmação manual, derivados com registo de caminho, limpeza de caminho
antigo para lixo recuperável e tombstone, índice antigo reescrito sem criar
pastas na leitura. Login esconde toasts/confirmações e limpa código/
resultado ao fechar. Pós-jogo persiste também em meta IndexedDB; assinatura
pós-jogo separada/cacheada. Testes ganham watchdog/filtro de leitura.

Limites que continuam: prova real em iPad/Mac/Safari/OAuth/Drive/YouTube/
MP4/MediaRecorder/Nvidia/tracking; login é bloqueio de entrada, não
encriptação; credenciais continuam locais em texto no browser; jogo activo/
preparado dispensa onboarding até terminar; sem PIN/login local desde v8.71.0; retenção de backups/cache pode
guardar identidade apagada mais tempo; limpeza de derivados não conhece
caminhos antigos nunca registados neste aparelho; memória de pico da
exportação/análise, extrapolação Nvidia sem frame, classificação fina de
timeout, continuidade mínima de tracking e testes directos dos motores DOM
continuam parciais. Módulo 07 continua eager; separação lazy completa é
refactor maior e não foi fingida.
