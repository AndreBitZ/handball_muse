# Google Drive como base de dados da app

Estrutura fixa: `handballmuse/País/Época/Clube/Equipa/Competição/Fase-zona/Jogos/jogo`; escalão é atributo da equipa, não pasta principal. A base central é `handballmuse/00 - Base de Dados/handball_muse_base_dados.json` e contém épocas, clubes, equipas, escalões como atributos, competições, atletas globais por CIPA com memberships, jogos, eventos e registos de jogos apagados. Ver `estrutura-drive.md`.

A app é estática e pública, por isso não guarda segredos no código. A ligação usa OAuth no browser, com o âmbito restrito `drive.file`: a app só acede aos ficheiros que criar e à pasta que o André escolher no Google Picker.

## Configuração única no Google Cloud

1. Criar ou escolher um projeto Google Cloud para `handball_muse`.
2. Em **APIs & Services > Library**, activar:
   - Google Drive API
   - Google Picker API
3. Em **Google Auth platform**, configurar a app OAuth:
   - nome: `handball_muse`
   - utilizador de teste: a conta Google do André, enquanto a app estiver em modo de teste
   - âmbito: `https://www.googleapis.com/auth/drive.file`
4. Em **Clients**, criar um cliente **Web application**:
   - Authorized JavaScript origin: `https://andrebitz.github.io`
   - guardar o Client ID terminado em `.apps.googleusercontent.com`
5. Em **Credentials**, criar uma API key:
   - restrição de aplicação: websites
   - referrer permitido: `https://andrebitz.github.io/*`
   - restrição de APIs: Google Picker API e Google Drive API
6. Na app, confirmar o rodapé **v1.2**, abrir **Google Drive — base de dados handballmuse**, rever o inventário do aparelho e carregar **Descarregar backup completo** antes de qualquer sincronização.
7. Colar Client ID e API key e carregar **Guardar configuração**.
8. Carregar **Ligar conta Google** e autorizar.
9. Carregar **Escolher pasta handballmuse** e seleccionar a pasta raiz `handballmuse` (não a antiga subpasta `jogos`).
10. Carregar **Testar ligação** e confirmar conta, pasta raiz e base central, sem gravar.
11. Carregar **Simular sincronização**, rever jogos locais/remotos/comuns, atletas, revisão seguinte e pastas previstas. A simulação não escreve nada.
12. Só depois confirmar a primeira sincronização. Ela funde os jogos do aparelho com os que já existirem na Drive, sem apagar nenhum dos lados; a sincronização automática só começa depois dessa primeira confirmação manual.
13. Carregar **Guardar CSV + JSON do jogo** quando forem precisos os ficheiros de análise desse jogo.

O Client ID e a API key ficam apenas no `localStorage` do aparelho. O token OAuth fica só em memória durante a sessão; fechar a app obriga a nova autorização silenciosa ou novo login, conforme o Google decidir.

## Comportamento

- O botão **Sincronizar Drive** no topo lê primeiro a base de dados remota, funde-a com a cópia do aparelho e grava o resultado na Drive.
- Depois da primeira sincronização manual confirmada, cada alteração agenda sincronização automática passados 3 segundos. Sem rede ou sem sessão Google válida, fica marcada como pendente e nada se perde no aparelho.
- A fusão é por jogo e, dentro do mesmo jogo, por evento (cada evento tem ID único e apagar evento deixa marca). Jogos diferentes criados em aparelhos diferentes ficam todos, e eventos registados em dois aparelhos no mesmo jogo não se apagam um ao outro.
- Apagar um jogo grava uma marca de apagado na base de dados, para ele não regressar na sincronização seguinte.
- O aparelho mantém uma cópia local completa para registar offline no pavilhão. Essa cópia é cache de trabalho; a fonte partilhada é a base de dados na Drive.
- **Guardar CSV + JSON do jogo** sincroniza primeiro a base de dados e depois actualiza `eventos.csv` e `jogo.json` na pasta desse jogo, dentro de País/Época/Clube/Equipa/Competição/Fase-zona, sem duplicados.
- CSV e JSON manuais continuam disponíveis como recurso offline.
