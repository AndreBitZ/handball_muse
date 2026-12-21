# Etapa 1 pós-jogo — segurança iPad/Mac (v8.46.0)

Objectivo: iPad regista ao vivo, Mac produz pós-jogo, sem base paralela,
sem substituir uma base maior por uma menor em silêncio e sem credenciais
fora do aparelho. Cortes automáticos ainda não entram nesta etapa.

## Papel do aparelho

Em Definições → Google Drive → Segurança deste aparelho:

- **Ao vivo (iPad)**: cria/prepara/retoma e regista jogos.
- **Pós-jogo (Mac)**: consulta, sincroniza e produz pós-jogo; não cria nem
  retoma registo ao vivo nem TESTE.
- Papel, nome do aparelho, identidade local e confirmação da primeira
  ligação ficam só neste aparelho. Nunca sincronizam para a Drive.
- Aparelho que já sincronizava antes da v8.46.0 fica confirmado e com
  papel Ao vivo por defeito, editável. Aparelho novo nasce sem papel e em
  só-leitura.

## Primeira ligação de um aparelho novo (Mac)

1. Abrir a app, fechar e reabrir; confirmar **v8.46.0 (JS)** no rodapé.
2. Definições → Google Drive → escolher **Pós-jogo (Mac)**, escrever o nome
   do aparelho e **Guardar papel**.
3. Colar Client ID e API key só nos campos mascarados da app. Nunca na
   conversa, nunca em fotografia. **Guardar configuração**.
4. **Ligar conta Google**.
5. **Escolher pasta handballmuse**: a pasta existente. Nunca criar outra.
   Mudar de pasta volta a pôr o aparelho em só-leitura.
6. **Inspeccionar base Drive — só leitura**: não cria pastas, não funde,
   não grava nada; mostra pasta, fonte, revisão, jogos, eventos, atletas,
   treinos e último escritor.
7. Comparar jogos/eventos/revisão com o iPad. Se disser base vazia ou não
   encontrada, parar: pasta ou conta errada.
8. **Confirmar base inspeccionada**. Confirmar ainda não grava nada; a
   confirmação fica ligada a pasta + revisão + checksum + contagens.
9. **Sincronizar agora**. A app volta a ler a Drive e só grava se for
   exactamente a base confirmada; faz backup completo relido antes de
   gravar, grava fragmentos/manifesto ou espelho e relê o que gravou.

## Bloqueios e conflitos

- Sem papel ou sem inspecção confirmada: sincronização bloqueada, incluindo
  automática e derivados. Nem pastas são criadas.
- Mac sem base ou com base vazia: bloqueado; nunca cria base nova/paralela.
- Pasta sem a base conhecida, revisão a regredir, base mais pequena que a
  conhecida ou apagamentos locais que encolhem a base: confirmação forte
  manual dupla e backup completo antes de gravar. Automática nunca confirma.
- Outro aparelho escreveu depois da revisão conhecida: conflito visível com
  último escritor/revisão. Sem alterações locais, adopta com aviso. Com
  alterações locais por enviar, automática pára e manual confirma a fusão
  por evento sem duplicar.
- Manifesto e espelho central registam último escritor (aparelho, papel,
  revisão, hora, versão), coberto por checksum no manifesto. Sincronização
  sem delta não reescreve manifesto nem muda o escritor registado.
- Backup forçado na primeira escrita, conflito, confirmação forte ou
  encolhimento; se falhar, a sincronização pára antes da fusão.
- Leitura de volta: backup, fragmentos alterados, manifesto e espelho
  central são relidos e conferidos por revisão/checksum/contagens.

## Credenciais

Client ID, API key Google e chave Nvidia opcional ficam só no aparelho,
mascaradas e nunca repostas. Antes de gravar, payload central, fragmentos,
manifesto, FAP separado, backup e derivados são verificados contra valores
e chaves de credencial; se aparecer uma, nada é gravado. A chave Nvidia
ainda não é usada nesta etapa; fica preparada local para o POC futuro.
