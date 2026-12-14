# Google Drive como base de dados da app

Estrutura fixa: `handballmuse/época/escalão/equipa/campeonato/Jogos/jogo`. A base central é `handballmuse/00 - Base de Dados/handball_muse_base_dados.json` e contém épocas, escalões, equipas, campeonatos, atletas por CIPA, jogos, eventos e registos de jogos apagados. Ver `estrutura-drive.md`.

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
6. Na app, abrir **Google Drive — handballmuse/jogos**, colar Client ID e API key e carregar **Guardar configuração**.
7. Carregar **Ligar conta Google** e autorizar.
8. Carregar **Escolher pasta jogos** e seleccionar `jogos` dentro de `handballmuse`.
9. Escolher a pasta raiz `handballmuse`. A primeira sincronização cria a estrutura e a base de dados na Drive, fundindo os jogos do aparelho com os que já existirem na Drive, sem apagar nenhum dos lados.
10. Carregar **Guardar CSV + JSON do jogo** quando forem precisos os ficheiros de análise desse jogo.

O Client ID e a API key ficam apenas no `localStorage` do aparelho. O token OAuth fica só em memória durante a sessão; fechar a app obriga a nova autorização silenciosa ou novo login, conforme o Google decidir.

## Comportamento

- O botão **Sincronizar Drive** no topo lê primeiro a base de dados remota, funde-a com a cópia do aparelho e grava o resultado na Drive.
- Com a conta ligada, cada alteração agenda sincronização automática passados 3 segundos. Sem rede ou sem sessão Google válida, fica marcada como pendente e nada se perde no aparelho.
- A fusão é por jogo, usando a data da última alteração. Jogos diferentes criados em aparelhos diferentes ficam todos. Se o mesmo jogo for alterado em dois aparelhos, fica a versão alterada mais tarde.
- Apagar um jogo grava uma marca de apagado na base de dados, para ele não regressar na sincronização seguinte.
- O aparelho mantém uma cópia local completa para registar offline no pavilhão. Essa cópia é cache de trabalho; a fonte partilhada é a base de dados na Drive.
- **Guardar CSV + JSON do jogo** sincroniza primeiro a base de dados e depois actualiza `eventos.csv` e `jogo.json` na pasta desse jogo, dentro de época/escalão/equipa/campeonato, sem duplicados.
- CSV e JSON manuais continuam disponíveis como recurso offline.
