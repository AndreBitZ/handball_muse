# Segurança — handball_muse

Documento orientador criado no bloco 2 dos pontos úteis de Boris Cherny.
Complementa `docs/PRODUCT.md`, `docs/DESIGN.md` e o registo histórico
`docs/seguranca-privacidade.md`. Objectivo: decidir sem presumir o pior nem
ser ingénuo — proteger dados de atletas, a base na Drive e a publicação,
sem bloquear o registo ao vivo.

## Activos e fronteiras

Activos: identidade de atletas (CIPA, ano de nascimento, fotos, incluindo
menores Sub18), eventos e minutos, base canónica na Drive, credenciais
Google e chave API guardadas no aparelho, chave Nvidia, frames de vídeo,
links de vídeo não listados e o repositório público que publica a app.

Fronteiras de confiança:

| Fronteira | O que atravessa | Regra |
|---|---|---|
| Aparelho (iPad/Mac, Safari) | dados locais, credenciais, vídeo local | fonte de trabalho offline; nada expira nem se apaga sozinho |
| Drive do André | base sincronizada, backups, fotos, dados FAP | base canónica; escrita só com inspecção e confirmação quando há risco |
| FAP oficial | calendários, boletins, plantéis, fotos | fonte oficial complementar; divergências guardam-se como estão e assinalam-se |
| GitHub Pages público | código da app, sem dados | tudo o que lá entra é público para sempre |
| YouTube não listado | vídeo por link com offset | quem tem o link vê e pode reenviar; não é privado |
| Ajudante Nvidia local | frames seleccionados, chave no Terminal | chave só em memória do processo; frames só com consentimento por execução |

## Modelo de ameaça

| Ameaça | Impacto | Controlo actual | Risco residual |
|---|---|---|---|
| Dados de equipas/atletas embutidos no bundle público | exposição permanente de menores e plantéis | app publicada sem dados; dados só da Drive ou do aparelho; pesquisa de nomes/identificadores no publicado tem de dar zero | erro humano numa publicação futura; mitigado por verificação e revisão |
| Texto importado (Drive, FAP, backup) executado no ecrã | XSS rouba sessão/dados do aparelho | escape em HTML/atributos, URLs só http/https, sem handlers inline gerados, CSP sem script inline | estilos inline permitidos por desenho; dependências do browser |
| Segredo em conversa, fotografia, log ou sincronização | tomada de conta ou abuso de API | segredos nunca em chat/fotos; campos mascarados e vazios; credenciais fora dos payloads de sync; chave Nvidia só na memória do Terminal | credenciais Google vivem no armazenamento do browser; máscara é interface, não cifra |
| Primeira sincronização cria base paralela ou vazia sobre a real | perda/duplicação da base | um botão Ligar e sincronizar: procura pasta existente, inspecciona em leitura, bloqueia vazio/paralelo/cascas, confirmação forte quando há risco, nunca pasta paralela | OAuth/Picker reais só se provam no aparelho |
| Dois aparelhos escrevem ao mesmo tempo | sobrescrita silenciosa | fragmentos com revisão e checksum, merge por identidade com tombstones, conflito visível, backup e read-back, âmbito de escrita por papel (Mac só pós-jogo) | Drive não dá compare-and-swap verdadeiro; janela de corrida mínima continua a existir |
| Actualização presa em cache ou em loop | versão antiga em jogo, rate limit do Pages | assets versionados, rodapé JS real, máximo um reload automático, sondagem espaçada com backoff em 429/403/503, nunca durante jogo activo | propagação Pages e aparelho continuam a exigir prova na segunda abertura |
| Aparelho perdido, partilhado ou emprestado | leitura de dados e credenciais locais | papel do aparelho local, onboarding Google primeiro, dados minimizados no ecrã (CIPA e data completa ocultos) | sem PIN por decisão do André: quem desbloqueia o aparelho abre a app; risco assumido e declarado |
| Frames de menores/identificáveis para API externa | exposição e retenção por terceiros | POC opcional, consentimento por execução, frames seleccionados com limites, Sub18 fica no método local sem autorização clara, API só sugere início/fim de cortes | termos de prototipagem podem reter conteúdo submetido; precisão com chave real por provar |
| Link de vídeo reenviado | terceiros vêem o jogo | YouTube não listado recomendado com aviso explícito; vídeo nunca vai para a Drive; MP4 local fica no Mac | não listado não é privado; privacidade do vídeo não é verificada pela app |
| Ajudante local abusado por outra página/processo | uso da chave Nvidia | escuta só em 127.0.0.1, ponte valida origem/janela e só encaminha health/test/chat, fechar o ajudante apaga a chave da memória | outro processo local com acesso ao utilizador continua fora do modelo |
| Dado oficial errado ou divergente | conclusão falsa sobre atleta/equipa | Dados FAP separados dos obtidos, divergências assinaladas sem inventar correcção, posição manual ganha à FAP | a fonte oficial pode continuar errada; a app não a corrige sozinha |
| Apagar atleta/jogo não apaga cópias históricas | retenção além do pedido | dupla confirmação, tombstone sincronizado, limpeza de identidade/foto/objectivos e de nome/CIPA em eventos/plantéis/treinos | backups antigos, fragmentos órfãos e fonte FAP fora da app exigem rotação/limpeza separada aprovada |

## Limites duros

- Nunca pedir, mostrar, fotografar ou registar passwords, códigos, Client
  secret, chaves API ou JSON de credenciais. Valor exacto cola-se só dentro
  da app ou do ajudante local, no aparelho do André.
- Nunca mandar apagar dados do Safari/site para actualizar: pode apagar
  jogos guardados. Actualizar é fechar e reabrir, confirmar rodapé; se o
  bootstrap antigo ficar preso, `atualizar.html` na raiz (fora do âmbito
  `app/`) instala/activa o service worker novo sem apagar dados.
- Nunca sincronizar base vazia, cascas vazias ou pasta paralela sobre a base
  real; nunca substituir base maior por menor sem confirmação forte e backup.
- Nunca publicar dados de atletas, CIPA, datas completas, fotos ou plantéis
  no repositório/Pages, nem em exports derivados quando o identificador não
  é necessário.
- Nunca enviar frames de menores ou atletas identificáveis para API externa
  sem autorização clara; nunca usar a API para identificar atletas.
- Nunca rodar a chave Google sem o André dizer. Quando ele disser: criar
  substituta restrita, colar só na app, testar, apagar a antiga.
- Aprovação automática não cobre acções externas ou irreversíveis: enviar,
  gastar, apagar, cancelar, partilhar e publicar fora do mandato da app
  continuam a pedir decisão do André.

## Publicação e incidente

Antes de publicar: testes completos verdes, nenhum dado real no diff,
versão nova no rodapé JS, e mensagem com a prova acumulada única. CI remoto
só conta quando o workflow estiver mesmo publicado e verde no GitHub;
qualidade local verde não é CI.

Se algo correr mal no aparelho: parar refresh/sincronização repetidos,
preservar dados, fotografar o ecrã sem segredos, fazer backup antes de
reparar, corrigir a causa dentro da app incluindo registos já afectados
quando aplicável, publicar versão nova e dizer o que ficou provado, parcial
e por provar. Em rate limit: esperar, reabrir uma vez, não insistir.
