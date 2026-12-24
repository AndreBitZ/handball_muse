# handball_muse

Ferramentas de análise ao vivo de andebol do Lusitano sénior feminino, construídas pelo André com o Muse.

## O que existe

- **muse_andebol** (Google Sheets) — folha de registo ao vivo no iPad, em utilização desde a J7 de 2026/27 (Lusitano × Monte, 12 dez 2026). Registo por toque com dropdowns, número que dá nome, confronto Lusitano × adversário em todas as variáveis, PACE simples/completo, xGolo por remate e índice de pontos por jogadora.
- **app/** — protótipo da web app de registo ao vivo que vai substituir a folha: botões grandes, mapa do campo tocável (Tipo + Zona num só toque), relógio de jogo automático, offline no iPad, confronto ao vivo e exportação CSV.
- **docs/definicoes.md** — definições fixadas pelo André, aplicadas à letra em todo o sistema.
- **docs/especificacao-app.md** — especificação da web app.
- **modelo/xgolo.md** — modelo xGolo: mapa de zonas, fórmula e valores ajustados.

## Documentos orientadores

- **docs/PRODUCT.md** — para quem, princípios, não-objectivos, autoridade e limites do André, prova e sucesso.
- **docs/DESIGN.md** — hierarquia visual, Ao vivo, consulta, relatórios e regras de mudança/defeito.
- **docs/SECURITY.md** — activos, fronteiras, modelo de ameaça, limites duros e publicação/incidente.
- **docs/definicoes.md** — definições literais do André; **docs/verificacao-ponta-a-ponta.md** — verificação automatizada e no aparelho.
- **docs/manutencao-semanal.md** — rotina semanal: código morto, fuzz, testes instáveis, bundle, docs, revisão automática e metas de optimização.
- **docs/modulos.md** — mapa de módulos e fronteiras da arquitectura.

## Princípios

1. A análise ao vivo nunca é só a nossa equipa: é Lusitano, adversário e o confronto entre elas, em todas as variáveis.
2. Sénior feminino e sub18 feminino analisam-se sempre em separado.
3. xG apresenta-se só por remate, de 0 a 1, sempre positivo.
4. Nada se inventa: jogadoras, números e posições só entram com fonte oficial ou confirmação do André.
5. Relatórios de jogo são detalhados, calculistas e frios nas conclusões.

## Estado

- Folha muse_andebol: congelada para teste em jogo real (12 dez 2026). Melhorias de redução de toques adiadas para depois do teste.
- Web app: v0.4 neste repositório (offline/PWA, ecrã sempre aceso, vários jogos guardados, plantéis editáveis, temporizadores de exclusão com situação numérica automática, 7m + exclusão guiado, partes e relógio por parte, campo que vira ao intervalo para os corredores não inverterem, sistema defensivo em campo registado em cada evento sem toques extra, alertas ao vivo por limiar, leitura de intervalo, confronto completo, blocos de 5 minutos, índice com pontos por 10 eventos, exportação CSV/JSON). Publicada em https://andrebitz.github.io/handball_muse/ para testar em treino e correr em paralelo com a folha antes de ser a ferramenta principal.
