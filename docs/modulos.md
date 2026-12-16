# handball_muse — módulos (v5.0.0)

A app deixou de ser um único ficheiro. `app/index.html` guarda só a estrutura
HTML; o CSS vive em `app/css/app.css` e o JavaScript em `app/js/*.js`.

## Ordem de carregamento (determinística)

Scripts clássicos, carregados por esta ordem em `index.html`, partilhando o
âmbito global — comportamento idêntico ao ficheiro único, sem ES modules
nesta fase para não arriscar ordem de arranque nem globais:

1. `01-utils-xg.js` — constantes, utilidades, tabela xGolo
2. `02-store-migracao.js` — store local, migração, snapshot, IndexedDB, save
3. `03-live-core.js` — relógio, xG por remate, pontos, registo de eventos
4. `04-jogos-equipas-perfis.js` — jogos, perfis de atleta/equipa, página do jogo
5. `05-relatorios-fap.js` — relatórios, dados FAP da Drive, scouting, treino
6. `06-live-render.js` — desenho do Ao vivo, confronto, timeline, alertas
7. `07-export-drive-config.js` — exportação CSV/JSON, configuração Drive
8. `08-tabs-consulta.js` — abas, agregados, filtros, ecrãs de consulta
9. `09-drive.js` — Google Drive: ligação, merge, sincronização
10. `10-main-boot.js` — arranque, relógio visual, service worker

Regras: nunca reordenar sem correr os testes; uma função nova entra no módulo
do seu tema; dados de equipas nunca entram no código — só do aparelho ou da
Drive ao sincronizar.

## Offline e versões

O service worker guarda todos os ficheiros na mesma cache versionada
(`muse-andebol-v5.0.0`). HTML, JS e CSS são rede-primeiro com cache como
recurso: com rede chega sempre o conjunto novo completo; sem rede abre o
conjunto guardado. Ao publicar, subir a versão no rodapé, em `APP_VERSION`
e na cache do service worker, e correr `node teste-app.js` e
`node teste-drive.js` (carregam os módulos pela ordem do `index.html`).
