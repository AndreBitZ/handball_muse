# Sincronização leve — estado e gates (v5.1.0)

Estado: base central única continua a ser reescrita inteira, bloco FAP incluído.
Separação do bloco FAP **não implementada**: sem prova em aparelho novo real +
sync interrompido + restore antigo, separar arrisca apagar FAP remoto. Não
publicar esse risco antes de jogo.

Implementado na fase segura:
- Integridade antes de gravar: payload validado (schema, jogos/eventos, IDs
  únicos) e checksum SHA-256 verificado antes do upload; base lida da Drive
  com checksum é verificada antes do merge. Bases antigas sem checksum
  continuam legíveis. Falha de integridade pára a sincronização sem sobrescrever.
- Merge preserva FAP remoto quando o aparelho local não tem FAP (testado).
- Backup datado antes de sobrescrever e snapshot local pré-migração mantêm-se.

Desenho futuro em duas fases:
1. Ficheiro FAP separado na Drive, só leitura para a app, versão própria;
   app lê os dois e escreve os dois, merge nunca apaga FAP ausente localmente.
2. Base de jogos sem `fap.escaloes`.
Testes obrigatórios antes da fase 2: aparelho novo vazio, aparelho antigo com
FAP, sync interrompido a meio, restore de backup antigo, checksum adulterado.

## v5.2.0 — separação FAP com gates
FAP completo grava primeiro em `handball_muse_fap.json`; só depois a base
central omite `fap.escaloes` e guarda referência. Leitura de referência sem
ficheiro pára sem sobrescrever se o aparelho não tiver FAP completo. Merge
prefere sempre FAP com escaloes (remoto ou local), restore antigo inline
continua legível. Interrupção antes da base central deixa base antiga intacta;
depois da base central, o ficheiro FAP já existe. Testado em simulação.
