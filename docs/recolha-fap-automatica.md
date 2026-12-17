# Recolha FAP automática auditável — etapa 5 (v8.8.0)

Autorização: André autorizou em 17 dez 2026 a recolha completa automática
para a Drive, sem revisão prévia. Agendamento activo: job
`recolha-fap-semanal`, segundas 09:00 Europe/Lisbon. A app não vai à
federação: a recolha corre fora da app, grava na Drive e a app lê ao
sincronizar. A app publicada continua sem dados de equipas embebidos.

## Mecanismo

- Config no repo: `scripts/fap_config.json` — sénior PO10 prova 10025,
  Zona 2 fase 28409; Sub18 PO12 prova 10026, Zona 2 fase 28125. Só
  competições/escalões, nenhum dado de equipas.
- Script: `python3 scripts/recolher_fap.py [config] [saida]
  [--base base_central.json] [--report relatorio.json]`
- Fonte única oficial: portal/ws FPA. Não inventa nem corrige dados.
- Plantéis são **acumulados dos boletins** de jogos realizados
  (`plantelTipo: acumulado_boletins`, nota na app e nos dados): convocadas
  pelo menos uma vez, não plantéis inscritos completos. Estreante pode
  não aparecer antes do primeiro boletim.

## Gate (nunca publicar parcial)

Código de saída não-zero e **nada escrito por cima do anterior** quando:
config inválida (2), falha de leitura/formato, escalão/equipa/jogo/
classificação em falta, boletim vazio, ids duplicados, plantel acumulado
vazio ou classificação ≠ equipas (3), read-back da base não bate (4).

Divergência interna FPA (soma do boletim ≠ resultado oficial, ex. J6
sénior) **não bloqueia**: é guardada como está, reportada no relatório e
assinalada na app, sem correcção inventada.

## Escrita

Atómica (temporário + fsync + replace), backup datado do anterior,
checksum SHA-256 dos escalões e da base, revisão da base +1 no merge,
merge preserva jogos/eventos/atletas/treinos/preferências e o FAP
`equipas`/`atletas` anterior, leitura de confirmação (read-back) de
revisão e checksum antes de declarar sucesso.

## Relatório de cada recolha

Contagens por escalão (equipas, jogos, boletins, atletas, classificação,
logos), bloqueantes, divergências internas, checksum, revisão da base e
contagens da base preservada. Sem CIPA nem datas de nascimento no relatório
nem no chat. Filenames sem acentos.

## Testes

`python3 scripts/teste_recolha_fap.py` — fixtures sem rede: recolha
completa, divergência interna, boletim vazio, falha de calendário, merge
preservador, merge parcial recusado, escrita atómica com backup/read-back
e config do repo.

## Limites frios

- A recolha depende do formato do portal/ws FPA; se mudar, o gate fecha e
  reporta em vez de publicar parcial — mas também não actualiza até corrigir.
- Recolhe tudo de novo em série, sem cache incremental; demora minutos.
- Plantel acumulado não é plantel inscrito; plantel de jogo continua a
  depender do boletim oficial pré-jogo.
