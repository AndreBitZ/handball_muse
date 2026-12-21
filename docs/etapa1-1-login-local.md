# Etapa 1.1 — Login local (PIN) iPad/Mac

Decisão de 21 dez 2026, corrigida pelo André no mesmo dia: aparelho novo
inicia a pedir os dados Google para sincronização, sincroniza e só depois
pede para criar o PIN, para não pedir mais os dados Google. Nas aberturas
seguintes pede só o PIN, sem tornar o Ao vivo mais lento.

## Desenho

- Aparelho novo: assistente inicial pede Client ID, API key e papel
  Ao vivo (iPad) / Pós-jogo (Mac), liga a conta, escolhe a pasta
  handballmuse existente, inspecciona em só leitura, confirma a base e
  sincroniza. Só depois pede criar PIN local (4 a 8 dígitos), escolher
  bloqueio por inactividade e guardar o código de recuperação mostrado uma
  única vez.
- Aparelho já configurado e sincronizado não repete Google: pede só PIN
  (ou entra na mesma sessão desbloqueada). Parcialmente configurado retoma
  no passo em falta; campos mascarados vazios mantêm valores guardados.
- PIN guardado só neste aparelho (`muse_andebol_lock_v1`), com salt e hash
  PBKDF2-SHA256. Nunca em claro, nunca sincroniza para a Drive, nunca entra
  em fragmentos, espelho, backups ou exports. A barreira de credenciais
  também bloqueia chaves de PIN/código de recuperação em payloads.
- O ecrã de bloqueio aparece antes dos módulos principais pintarem dados;
  a app e os dados locais carregam atrás dele. Desbloqueio vale para a
  sessão do separador (reload na mesma sessão não volta a pedir PIN; nova
  sessão pede).
- Inactividade configurável: nunca, 5, 15, 30, 60 ou 120 minutos.
  **Nunca bloqueia a meio de jogo activo**, incluindo reload durante o
  registo e bloqueio manual recusado com jogo activo. O relógio de
  inactividade só conta depois do fim do jogo.
- Tentativas erradas contam e impõem espera crescente (a partir da 3.ª).
- Recuperação sem apagar dados: código de recuperação ou reconfiguração
  Google exacta (Client ID + API key já guardados neste aparelho, colados
  só no ecrã de recuperação). Redefinir gera PIN e código novos.
- Definições: alterar PIN (pede o actual), guardar inactividade, bloquear
  agora, novo código de recuperação e desactivar login local (pede o PIN
  actual). Campos de PIN/credenciais nunca são repostos num redesenho.

## Limites honestos

É uma fechadura de entrada no aparelho, não encriptação da base: quem tiver
acesso físico/desbloqueado ao browser e às ferramentas de desenvolvimento
pode contorná-la. Protege quem abre o link/app sem conhecer o PIN; a
segurança real dos dados continua a ser a conta Google, a pasta Drive e o
bloqueio do próprio iPad/Mac. Sem PIN e sem código de recuperação, a
recuperação é a reconfiguração Google exacta; os dados não são apagados
pelo bloqueio.

## Prioridade 6 da auditoria (v8.64.0)

Jogo deliberadamente preparado — ambos plantéis com pelo menos sete
atletas identificadas, zero eventos e relógio a zero — conta como jogo
activo para PIN, onboarding Google e vigilante de actualização. Casca
vazia ou plantel incompleto continua a exigir login; jogo terminado
também volta a exigir PIN.
