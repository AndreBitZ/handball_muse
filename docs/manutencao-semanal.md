# Manutenção semanal

Rotina criada no bloco 3 dos pontos úteis de Boris Cherny: manutenção
regular sem acompanhamento constante, sem publicar alterações arriscadas
sem prova. A rotina **mede e reporta**; correcções entram como qualquer
outra mudança — testes antes/depois, versão, rodapé JS a confirmar no
aparelho. Publicado não é visto.

## Automatizado

```bash
npm run manutencao              # bundle, código morto, fuzz, revisão, docs
npm run manutencao:instaveis    # + repetir suites rápidas 3x (instabilidade)
npm run qualidade:completa      # inclui a manutenção no completo
```

`scripts/manutencao-semanal.mjs` usa só dados sintéticos, sem rede nem
dados reais, e nunca apaga nem publica nada:

1. **Bundle/optimização** — app/JS/CSS/precache/index contra as metas e
   módulos maiores listados; nenhum módulo acima de 60 KB.
2. **Código morto** — exports sem referência externa e classes CSS sem
   uso são **candidatos reportados**, nunca apagados pela rotina: o
   registo dinâmico de módulos pode usar nomes que a pesquisa textual não
   vê. Apagar exige revisão à mão e qualidade completa verde depois.
3. **Fuzz** — 2000 iterações determinísticas (seed fixa, reproduzível)
   sobre validadores de contrato, xG/pontos e fragmentos: validador
   nunca lança, xG fica em 0–1, segunda sincronização escreve 0
   fragmentos. Falha de fuzz é defeito a corrigir na causa, com o caso
   mínimo guardado como teste.
4. **Revisão automática** — falha com `eval`, `new Function` ou padrão
   de segredo no código servido; `console.log`, TODO/FIXME e `innerHTML`
   são contados e reportados para revisão à mão, sem falhar sozinhos.
5. **Docs** — PRODUCT/DESIGN/SECURITY, verificação ponta a ponta, esta
   rotina e módulos presentes e ligados no README; versões antigas
   citadas são reportadas para actualizar.
6. **Testes instáveis** (`--instaveis`) — contratos, núcleo puro e
   ponta a ponta repetidos 3x; resultados divergentes = instabilidade a
   corrigir na causa (tempo, ordem, estado partilhado), nunca repetir
   até passar nem aumentar timeout sem medir.

## CI e revisão de código

`.github/workflows/verificar.yml` corre qualidade completa em push/PR e,
agendado semanalmente (segunda 06:00 UTC) ou manual, qualidade completa
mais `manutencao:instaveis`. Permissões só de leitura; a rotina não
publica, não aprova e não faz merge sozinha — revisão automática é o
relatório da manutenção mais a qualidade verde, e a decisão de publicar
continua a exigir prova e rodapé confirmado.

Limite conhecido: publicar o workflow exige permissão GitHub workflows
que a integração actual não tem (403); enquanto isso o CI remoto não está
aplicado e a mesma suite corre localmente. Não declarar CI verde sem o
workflow no GitHub a correr.

## Metas de optimização

| Medida | Meta |
|---|---:|
| App / JS / CSS / precache / index | ≤ 2,10 MB / 1,87 MB / 161,5 KB / 2,09 MB / 32 KB |
| Maior módulo JS | ≤ 60 KB |
| Qualidade completa em CI (p90) | < 5 min |
| Suite rápida local | < 60 s |
| Segunda sincronização sem alterações | 0 fragmentos |
| Fuzz semanal | 2000 iterações, seed fixa, 0 lançamentos |
| Testes instáveis | 3 repetições, resultados idênticos |

Falha de meta pede optimização medida antes/depois (bundle, render,
sync, CI), nunca baixar a meta nem optimizar às cegas. Metas de aparelho
(segunda abertura, toque, aba) vivem em
`docs/verificacao-ponta-a-ponta.md` e medem-se em Safari.

## Ordem semanal segura

1. Correr `npm run manutencao:instaveis` e ler o relatório inteiro.
2. Corrigir primeiro o que falha (fuzz, instabilidade, meta), na causa.
3. Código morto só sai com revisão à mão e qualidade completa verde.
4. Docs actualizados na mesma mudança que os torna falsos.
5. Publicar só com testes verdes e dizer o rodapé exacto a confirmar na
   segunda abertura, sem apagar dados do Safari.
