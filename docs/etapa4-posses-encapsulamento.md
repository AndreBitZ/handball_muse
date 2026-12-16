# Etapa 4 — posses ligadas, cobertura e encapsulamento parcial (v5.7.0)

## Posses ligadas derivadas

Novo módulo encapsulado `app/js/12-etapa4-posses.js`, carregado depois do
núcleo ao vivo e antes dos ecrãs de consulta. Expõe apenas a interface
congelada `window.HandballPossessions` (`stats`, `text`, `html`,
`coverageText`) e três nomes de compatibilidade já usados pelos ecrãs
(`possessionStats`, `possessionText`, `possessionHtml`). Helpers internos
ficam privados dentro da IIFE.

Sem toques novos no registo. Cada posse derivada guarda equipa, parte,
início/fim registados, eventos, remates, golos, perdas, xG, desfecho,
janela estimada até à posse seguinte, confiança e sinal de ressalto
desconhecido quando há novo evento da mesma equipa depois de remate
defendido/fora.

Regras de fecho:

- golo, perda de bola, falha técnica e roubo sofrido fecham a posse;
- mudança de equipa ou fim da parte fecha sem desfecho terminal se ele não
  foi registado;
- Time-out não entra nas posses;
- remate defendido/fora não fecha automaticamente, porque o ressalto pode
  ficar na mesma equipa e isso não é registado.

A página do jogo, o detalhe em Jogos e o relatório visual mostram confronto
das duas equipas com posses, golos/posse, xG/posse, remates/posse,
perdas/posse, janela média, desfechos e lista posse a posse.

## Confiança e cobertura

Cada leitura mostra denominadores e cobertura: eventos usados/total,
Time-outs excluídos, posses com desfecho terminal, remates com xG e eventos
com jogadora. Dados antigos importados de Sheets são assinalados como
estimativa, com tempos por bloco e sem jogadora.

Limite frio: o início real da posse, a recuperação da bola e o ressalto não
são registados. Portanto a duração é janela estimada entre eventos, não
duração oficial da posse. Posse sem desfecho terminal tem confiança baixa.

## Encapsulamento

Parcial e seguro nesta etapa. O módulo novo está encapsulado e testado. Os
módulos antigos continuam scripts clássicos com globais partilhados
(`store`, `game`, funções chamadas por HTML inline); encapsular tudo de uma
vez antes de prova completa no aparelho arriscava partir arranque, registo
ao vivo e sincronização. Próximo passo: encapsular módulo antigo a módulo,
começando pelos mais isolados, com testes próprios e sem mudar comportamento.

API key não foi tocada.
