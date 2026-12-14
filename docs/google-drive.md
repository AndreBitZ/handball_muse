# Ligação da app ao Google Drive

Destino fixo: pasta `jogos` dentro de `handballmuse`.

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
9. Carregar **Guardar CSV + JSON na Drive** para o primeiro envio de teste.

O Client ID e a API key ficam apenas no `localStorage` do aparelho. O token OAuth fica só em memória durante a sessão; fechar a app obriga a nova autorização silenciosa ou novo login, conforme o Google decidir.

## Comportamento

- O botão **Guardar na Drive** no topo envia CSV e JSON do jogo seleccionado.
- Os nomes mantêm o formato sem acentos já usado na exportação manual.
- Se a app já tiver criado um ficheiro com o mesmo nome em `handballmuse/jogos`, actualiza esse ficheiro em vez de criar duplicado.
- CSV e JSON manuais continuam disponíveis como recurso offline.
- Sem rede, o registo do jogo continua offline; o envio para a Drive espera por rede.
