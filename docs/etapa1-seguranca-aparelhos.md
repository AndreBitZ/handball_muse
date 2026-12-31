# Etapa 1 pós-jogo — segurança iPad/Mac (v8.46.0)


> **Actualização v8.166.0 (31 Dec 2026):** Mac é **Principal** (gestão, base de dados, análise, pós-jogo, TESTE local e sincronização completa estrutural); iPad é **Ao vivo/consulta** (jogos reais/eventos e consulta, sem gestão estrutural, base de dados destrutiva ou edição pós-jogo). Papel antigo `postgame` migra para `principal` sem perder dados. Actualizar Mac e iPad antes de sincronizar qualquer um; prova Mac primeiro, iPad depois. O texto histórico abaixo fica como registo das etapas.

Objectivo: iPad regista ao vivo, Mac produz pós-jogo, sem base paralela,
sem substituir uma base maior por uma menor em silêncio e sem credenciais
fora do aparelho. Cortes automáticos ainda não entram nesta etapa.

## Papel do aparelho

Em Definições → Google Drive → Segurança deste aparelho:

- **Ao vivo/consulta (iPad)**: cria/prepara/retoma e regista jogos.
- **Principal (Mac)**: consulta, sincroniza e produz pós-jogo; não cria nem
  retoma registo ao vivo nem TESTE.
- Papel, nome do aparelho, identidade local e confirmação da primeira
  ligação ficam só neste aparelho. Nunca sincronizam para a Drive.
- Aparelho que já sincronizava antes da v8.46.0 fica confirmado e com
  papel Ao vivo por defeito, editável. Aparelho novo nasce sem papel e em
  só-leitura.

## Primeira ligação de um aparelho novo

A app abre directamente no assistente Google (sem PIN/login local):

1. Colar Client ID e API key só nos campos mascarados, escolher papel
   Ao vivo/consulta (iPad) ou Principal (Mac), escrever o nome do aparelho e guardar.
   Nunca credenciais na conversa nem em fotografia.
2. **Ligar conta Google**.
3. **Escolher pasta handballmuse**: a pasta existente. Nunca criar outra.
   Mudar de pasta volta a pôr o aparelho em só-leitura.
4. **Inspeccionar base Drive — só leitura**: não cria pastas, não funde,
   não grava nada; mostra pasta, fonte, revisão, jogos, eventos, atletas,
   treinos e último escritor. Comparar com o aparelho principal; base vazia
   ou não encontrada significa parar: pasta ou conta errada.
5. **Confirmar base inspeccionada**. Confirmar ainda não grava nada; a
   confirmação fica ligada a pasta + revisão + checksum + contagens.
6. **Sincronizar agora**. A app volta a ler a Drive e só grava se for
   exactamente a base confirmada; faz backup completo relido antes de
   gravar, grava fragmentos/manifesto ou espelho e relê o que gravou.
7. Depois da sincronização, a app abre directamente no Hoje. Nas
   aberturas seguintes não volta a pedir os dados Google nem PIN.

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
