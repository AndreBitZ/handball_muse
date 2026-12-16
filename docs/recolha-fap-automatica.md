# Recolha FAP automática — mecanismo e agendamento proposto

Estado: mecanismo pronto, agendamento **proposto** (não activado sem confirmação do André).

- Script: `scripts/recolher_fap.py <config.json> [saida.json]`
  - Config fora da app: escalões, competição, prova e fase oficiais. A app publicada
    continua sem dados de equipas embutidos.
  - Fonte única: portal/ws FPA oficial. Não inventa nem corrige dados.
  - Valida soma de golos de cada boletim contra o resultado oficial e reporta
    divergências (ex.: divergência interna FPA já conhecida num jogo sénior).
  - **Não escreve na Drive.** Saída é JSON local para revisão.
- Merge para a Drive/base central: passo separado, só depois de rever falhas de
  leitura e divergências; mantém estrutura `handballmuse/00 - Base de Dados/FAP/`
  e bloco `fap` na base central, com backup antes.
- Agendamento proposto:
  1. Segunda-feira 09:00, depois de cada jornada: recolher, validar, reportar
     contagens e divergências; merge só sem divergências novas ou com decisão do André.
  2. Véspera de jogo 20:00: verificar boletim/plantéis do próximo adversário.
  3. Dia de jogo, 5 min antes: plantéis oficiais como já autorizado nas tarefas de jogo.
- Gate: se o portal mudar formato ou houver falhas de leitura, parar e reportar;
  nunca publicar FAP parcial por cima do anterior.
