# Estrutura da Drive — handball_muse

A Drive é a base de dados da app. A organização é sempre:

```text
handballmuse/
  00 - Base de Dados/
    handball_muse_base_dados.json
  2026-27/
    Sénior Feminino/
      Lusitano FC/
        PO10 - Campeonato Nacional 2ª Divisão Feminina - Zona 2/
          Jogos/
            2026-12-12 - J07 - Lusitano FC x ACD Monte/
              jogo.json
              eventos.csv
              boletim_fpa.json
      ACD Monte/
        PO10 - Campeonato Nacional 2ª Divisão Feminina - Zona 2/
          Jogos/
    Sub18 Feminino/
      Lusitano FC/
        PO12 - Campeonato Nacional Sub18 Feminino - Zona 2/
          Jogos/
            2026-12-13 - J09 - ACD Monte x Lusitano FC/
              jogo.json
              eventos.csv
              boletim_fpa.json
```

## Regras

- Hierarquia fixa: **época → escalão → equipa → campeonato → Jogos → jogo**.
- O jogo fica arquivado uma vez, na equipa do André. A pasta da equipa adversária guarda a sua estrutura no mesmo campeonato, sem duplicar o registo do jogo.
- A base central em `00 - Base de Dados` guarda épocas, escalões, equipas, campeonatos, atletas, jogos, eventos e marcas de jogos apagados.
- Cada atleta é identificada pelo **CIPA**, número único e exclusivo da federação. A base privada guarda CIPA, nome completo e data de nascimento.
- Na web app aparece apenas **número na equipa, primeiro nome e último nome**, sem acentos. CIPA e data de nascimento não aparecem no ecrã de registo.
- Cada evento guarda número, nome curto e CIPA, para a análise seguir a mesma atleta entre escalões, equipas e épocas mesmo quando muda de número.
- `eventos.csv` é a tabela de análise do jogo. `jogo.json` é o registo completo desse jogo. `boletim_fpa.json` guarda a ficha oficial da federação quando recolhida.
- O aparelho mantém cópia local para registar offline. Ao sincronizar, a app lê primeiro a base remota, funde por jogo e por CIPA, e só depois grava.
