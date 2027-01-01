# Especificação da web app de registo ao vivo

Substitui a folha muse_andebol quando estiver provada. Até lá, a folha é a ferramenta principal e a app corre em paralelo em treino e depois em jogo.

## Objectivo

Registar um evento em 3 toques, sem perder informação face à folha:

- **Remate**: atleta → zona de campo (Tipo + Zona) → destino na baliza 7 8 9 / 4 5 6 / 1 2 3 (● Golo predefinido, ✕ Defesa ao tocar; moldura Poste, à volta Fora; Saltar destino pede resultado de emergência). Ver `definicoes.md`.
- **Evento sem remate**: número da jogadora → resultado. Acabou.

## Requisitos

1. **Offline primeiro.** Funciona sem rede no pavilhão, guarda no aparelho e sincroniza/exporta depois. Instalável no ecrã principal do iPad (PWA).
2. **Relógio de jogo.** Iniciar/pausar no apito e nos time-outs; cada evento fica com minuto e segundo automáticos. Timeline minuto a minuto própria.
3. **Botões grandes**, pensados para toque com o jogo a decorrer. Modo diurno e nocturno automáticos.
4. **Equipa derivada** da grelha de números escolhida, sem campo Equipa separado. Plantéis editáveis antes do jogo, adversário registável só pelo número.
5. **Situação numérica** como alternador visível, com destaque quando não é Igualdade.
6. **Guarda-redes do Lusitano em campo** como estado, muda só na substituição.
7. **Confronto ao vivo** num ecrã: resultado, golos, remates, eficácia, xG total e diferença, perdas, PACE simples/completo, blocos de 5 minutos, índice por jogadora e pontos GR. Todas as variáveis dos dois lados, sempre.
8. **Desfazer** o último evento num toque. Lista de eventos visível e editável.
9. **Exportação** CSV/JSON no fim do jogo, compatível com a análise e com a folha da época.
10. **Definições do André à letra** (ver `definicoes.md`): PACE, sequência do 7m, leitura de sofridos, índice com xGolo.
11. **Campo que vira ao intervalo.** As equipas trocam de campo e esquerda/direita do ecrã trocam com elas, para os corredores da 2.ª parte não ficarem invertidos. Vira automaticamente no botão Intervalo e pode ser forçado à mão.
12. **Sistema defensivo em campo** das duas equipas (6-0, 5-1, 3-2-1, 4-2, Individual, Outra) como estado: muda só quando o sistema muda e fica registado em cada evento, sem toques extra. Permite avaliar o que cada sistema concede em remates, golos e xG.
13. **Alertas ao vivo por limiar**, os mesmos da leitura de intervalo, sem esperar pelo intervalo: diferença de xG estrutural, perdas por parte, exclusões, peso do trio adversário, Pontos GR e 7m concedidos. Com amostras mínimas para não alertar sobre ruído.

## Fora de âmbito, por agora

- Assistências, blocos e quem roubou a bola (custo de toques maior que o ganho).
- Minutos jogados por jogadora (exigiria registar substituições).
- Sincronização multi-aparelho em tempo real.

## Validação

1. Protótipo testado em treino.
2. Um a dois jogos em paralelo com a folha, comparando registos.
3. Só depois passa a ferramenta principal. Julgar depois de três jogos, não depois de um.

## v1.3 — cinco abas com bloqueio Ao vivo

- Abas: Criar jogo, Ao vivo, Jogos, Equipas, Jogadoras.
- Sem jogo activo, Ao vivo está bloqueada e as restantes desbloqueadas.
- Criar/preparar/retomar um jogo abre Ao vivo e bloqueia as restantes até Fim do jogo.
- Fim do jogo pede confirmação com marcador/eventos, desbloqueia e abre o jogo em Jogos.
- Salvaguardas: retoma automática de jogo activo ao reabrir, saída de emergência com dupla confirmação sem terminar, resumo do adversário antes do bloqueio, sincronização Drive adiada enquanto o relógio corre.
- Criar jogo usa catálogo de equipas da base e carrega plantéis por CIPA quando existem.
- Jogos/Equipas/Jogadoras consultam a cópia local sincronizada da Drive, com filtros época/escalão/campeonato; acumulados só de jogos terminados e sem misturar escalões.
