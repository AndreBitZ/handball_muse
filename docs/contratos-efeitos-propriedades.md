# Contratos de efeitos e testes de propriedades

Ideia Blood adaptada sem mudar de linguagem (31 Dez 2026).

## Etapa 1 — efeitos declarados

Cada acção central declara `le`, `escreve` e `rede`
(`nenhuma`, `local` ou `drive`) em
`app/js/00c-estado-central.mjs`. A camada de contexto verifica
escritas por domínio de topo em `mutateGame` e `mutateStore`:
escrita fora do âmbito declarado é recusada e reposta, incluindo
mutação aninhada e snapshot parcial. Acção nova sem contrato falha
no verificador e na suite de contratos.

Limites honestos:

- `le` e `rede` são declaração auditável; leitura não é bloqueada
  em runtime e rede é verificada estaticamente fora dos mutadores.
- Substituição, migração, adopção, importação, restauro e fusão de
  sincronização declaram âmbito total `store.*`, porque podem tocar
  todos os domínios; não são escrita livre silenciosa.
- Anotações derivadas da organização são escritas reais e estão
  declaradas nos âmbitos que as invocam.
- Escrita directa fora das acções centrais continua proibida pelo
  verificador, mas JavaScript não oferece a garantia de compilador
  de uma linguagem com efeitos.

## Etapa 2 — propriedades de sincronização

`teste-propriedades-sync.mjs` gera casos determinísticos com seed
fixa e verifica invariantes de fusão, fragmentos, segunda
sincronização e tombstones. Corre na qualidade rápida e completa.

Publicado não é provado no aparelho: Mac primeiro, segunda abertura,
sincronização e segunda sincronização igual com 0 fragmentos, só
depois iPad.
