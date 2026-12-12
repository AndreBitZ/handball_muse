# Modelo xGolo

## Mapa de zonas (André, 2026-12-08)

- Z1 ponta esquerda · Z2 penetração/6m esquerda · Z3 penetração/6m centro · Z4 penetração/6m direita · Z5 ponta direita
- Z6 9m esquerda · Z7 9m centro · Z8 9m direita
- Remates de pivot usam Z2/Z3/Z4 (esquerda/centro/direita).
- Contra-ataque, 7m e baliza aberta são categorias próprias.
- Z9 do mapa original nunca foi definida pelo André. Não atribuir remates a Z9 nem inventar o seu significado.

## Fórmula

Regressão logística: xG = 1 / (1 + e^−Z), com Z = β0 + β1·X1 + … + βn·Xn. Resultado de 0 a 1 (0,72 = 72% de probabilidade de golo).

## Ajuste actual

Ajustado em 2026-12-08 aos 459 remates mapeáveis das jornadas 1–5, só por categoria de remate, Z3 como referência, regressão penalizada (Firth).

xG por remate em utilização:

| Categoria | xG |
|---|---|
| Contra-ataque | 0,838 |
| Pivot centro (Z3) | 0,833 |
| 7m | 0,740 |
| Baliza aberta | 0,654 |
| Penetração/6m direita (Z4) | 0,635 |
| Penetração/6m esquerda (Z2) | 0,583 |
| Ponta esquerda (Z1) | 0,577 |
| Penetração/6m centro (Z3) | 0,544 |
| Pivot esquerda (Z2) | 0,500 |
| Ponta direita (Z5) | 0,427 |
| 9m centro (Z7) | 0,411 |
| 9m direita (Z8) | 0,250 |
| 9m esquerda (Z6) | 0,214 |
| Pivot direita (Z4) | 0,950 ⚠ artefacto |

⚠ Pivot direita: n=9, 9/9 golos, intervalo de confiança de 95% entre 0,49 e 1,00. Não é um valor real, é amostra pequena. Só contra-ataque, pivot centro e 7m estão significativamente acima de Z3.

## Reajustes agendados

- Depois da J12 (24 jan 2027) e depois da J18 (14 mar 2027), com os remates das cópias de cada jornada.
- Apresentar antigo contra novo ao André e só actualizar com a confirmação dele, porque muda a pontuação do índice a meio da época.
