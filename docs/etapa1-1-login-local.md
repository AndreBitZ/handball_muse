# Etapa 1.1 — PIN/login local removido (v8.71.0)

Decisão do André, 21 dez 2026: **remover o PIN para já**.

- Aparelho novo: assistente inicial pede Client ID, API key e papel
  Ao vivo/consulta (iPad) / Principal (Mac), liga a conta, escolhe a pasta
  handballmuse existente, inspecciona em só leitura, confirma a base e
  sincroniza. Depois abre directamente no **Hoje**.
- Aparelho já configurado e sincronizado abre directamente, sem PIN,
  sem código de recuperação e sem bloqueio por inactividade.
- No arranque, a app limpa apenas o estado PIN antigo
  (`muse_andebol_lock_v1` e a chave de sessão antiga). Jogos, dados
  locais, configuração Google, papel do aparelho e base Drive ficam
  intactos.
- Jogo real/preparado continua a não ficar preso atrás do onboarding
  Google; casca vazia não dispensa a configuração inicial.
- Segurança que fica: papel iPad/Mac, primeira ligação só leitura,
  confirmação da base, bloqueio de base vazia/paralela, credenciais
  mascaradas só no aparelho e barreira de credenciais antes de gravar
  na Drive (incluindo chaves PIN legadas em payloads).
- Limite honesto: sem PIN, quem abrir a app neste aparelho entra nos
  dados locais. A protecção passa a ser o bloqueio do próprio
  iPad/Mac e a conta Google/Drive.
