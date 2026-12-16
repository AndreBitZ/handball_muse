# Etapa 3 — treino/carga e voz confirmada (v5.6.0)

## Treino e carga

Em **Mais → Treino / Foco**:

- criar sessão com data, época, escalão, equipa, foco e duração;
- presença por atleta, carga percebida RPE 1–10 e minutos individuais;
- carga total por atleta = RPE × minutos;
- histórico filtrado por época, escalão e equipa — sénior e Sub18 nunca misturados;
- botão para usar o foco da semana derivado do último jogo do mesmo escalão/equipa;
- objectivos de golos/rating da atleta aparecem na linha de presença;
- perfil da atleta mostra, por escalão, presenças, minutos de carga, RPE médio, carga total e últimas sessões;
- sessões vivem em `store.treinos`, sincronizam na base central da Drive, fundem por ID/`updatedAt` e apagamentos usam tombstones em `deletedTreinos`.

A app continua neutra e vazia: equipas e plantéis vêm do aparelho/Drive, sem dados embutidos.

## Voz opcional

No **Ao vivo**, botão de microfone opcional com Web Speech em `pt-PT` quando o navegador o expõe.

Exemplos:

- “onze golo penetração centro”
- “adversária dez perda de bola”
- “trinta e um defesa ponta esquerda”
- “onze roubo feito”

Regras duras:

- a transcrição e a interpretação aparecem no ecrã;
- nada é gravado antes de carregar **Confirmar e gravar evento**;
- comando incompleto ou número fora do plantel não pode ser confirmado;
- remate exige tipo/zona reconhecidos;
- cancelar não grava nada;
- a voz nunca substitui o registo por toque.

Limite frio: no iOS/Safari a Web Speech pode não estar exposta à web app. Nesse caso o botão fica indisponível com explicação, o toque continua completo e existe campo para escrever/interpretar um comando. Ruído do pavilhão e nomes/números parecidos podem gerar transcrições erradas — por isso a confirmação visual é obrigatória.

Vídeo continua só pós-jogo, por link e desfasamento.
