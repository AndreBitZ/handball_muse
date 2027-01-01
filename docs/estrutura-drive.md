# Estrutura da Drive — handball_muse

A Drive é a base de dados da app. A organização é sempre:

```text
handballmuse/
  00 - Base de Dados/
    handball_muse_base_dados.json
    atletas_fpa.json
    Backups/
  Portugal/
    2026-27/
      Lusitano FC/
        Lusitano FC Sénior Feminino/
          PO10/
            Fase 1 · Zona 2/
              Jogos/
                2026-12-12 - J07 - Lusitano FC x ACD Monte/
                  jogo.json
                  eventos.csv
                  boletim_fpa.json
            Fase 2/
              Jogos/
          Taça de Portugal/
            16 avos de final/
              Jogos/
        Lusitano FC Sub18 Feminino/
          PO12/
            Fase 1 · Zona 2/
              Jogos/
                2026-12-13 - J09 - ACD Monte x Lusitano FC/
                  jogo.json
                  eventos.csv
                  boletim_fpa.json
      ACD Monte/
        ACD Monte Sénior Feminino/
          PO10/
            Fase 1 · Zona 2/
              Jogos/
                indice_jogos.json
```

## Regras

- Hierarquia fixa: **País → Época → Clube → Equipa do escalão → Competições → Fase/Zona no campeonato ou Eliminatória na Taça → Jogos → jogo**. Escalão é atributo da equipa, não pasta-pai. Campeonato/Taça não são pais da equipa: são **participações** da mesma equipa. Exemplo: a mesma equipa sénior participa em PO10 Fase 1 Zona 2, Taça de Portugal 16 avos de final e, quando existir, PO10 Fase 2, sem mudar de identidade nem mover jogos antigos. Portugal é o país por omissão; outro país só aparece quando os dados o trazem. Campeonato organiza-se por fases e zonas; Taça organiza-se por eliminatórias (1.ª eliminatória, 2.ª eliminatória, 16 avos de final, 8 avos de final, Quartos de final, Meias-finais, Final), sem zona nem fase genérica e sem inventar jogos para eliminatórias futuras. Sem etapa conhecida, a pasta derivada diz **Fase/Zona por definir** no campeonato ou **Eliminatória por definir** na Taça; a app não inventa etapa. IDs estáveis separam competição, fase e participação por época/escalão, preservando IDs antigos de clube/equipa e contagens na migração.
- O jogo fica arquivado uma vez, na equipa do André. A pasta da equipa adversária recebe `indice_jogos.json`, um apontador para o caminho canónico, sem duplicar o registo do jogo.
- A base central em `00 - Base de Dados` é a **fonte canónica**: guarda países, épocas, clubes, equipas com escalão como atributo, competições, fases/zonas e eliminatórias, participações equipa–competição, atletas, jogos, eventos, índice de adversários, validação, checksum e marcas de jogos/eventos apagados. `jogo.json` e `eventos.csv` são derivados.
- Antes de sobrescrever a base remota numa sincronização manual, e na primeira sincronização de cada dia, a app guarda uma cópia datada em `00 - Base de Dados/Backups/` e uma cópia local anterior à fusão.
- Classificação usa catálogos e normalização: época `2026-27`, jornada `J07`, campeonato com ID `PO10`/`PO12`, ID da prova FPA e ID do jogo FPA. Texto livre não cria pastas duplicadas por acento ou formato.
- A fusão do mesmo jogo é por evento, com ID único e marcas de eventos apagados, para dois aparelhos não apagarem eventos um do outro.
- A app valida classificação, jornada, ID FPA, números duplicados, CIPA duplicado e atletas sem CIPA. Avisos aparecem no jogo e na base, sem bloquear o registo ao vivo.
- Cada atleta é identificada pelo **CIPA**, número único e exclusivo da federação. `atletas_fpa.json` e `boletim_fpa.json` guardam nome completo e data de nascimento; a base sincronizada pela app guarda só ano de nascimento.
- Na web app aparece apenas **número na equipa, primeiro nome e último nome**, sem acentos. CIPA e data de nascimento não aparecem no ecrã de registo.
- Cada evento guarda número, nome curto e CIPA, para a análise seguir a mesma atleta entre escalões, equipas e épocas mesmo quando muda de número.
- `eventos.csv` é a tabela de análise do jogo. `jogo.json` é o registo completo desse jogo. `boletim_fpa.json` guarda a ficha oficial da federação quando recolhida.
- O aparelho mantém cópia local para registar offline. Ao sincronizar, a app lê primeiro a base remota, funde por jogo e por CIPA, e só depois grava.
