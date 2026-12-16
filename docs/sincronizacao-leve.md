# Sincronização leve — desenho (não implementado)

Estado: base central única reescrita inteira, bloco FAP pesado incluído.
Risco de separar já: aparelho novo pode sincronizar base sem FAP e apagar bloco remoto no merge, ou ficar sem dados FAP.
Desenho seguro futuro:
1. Ficheiro FAP separado na Drive, só leitura para a app, versão própria.
2. Base de jogos sem fap.escaloes, merge nunca apaga FAP se ausente localmente.
3. Migração em duas fases: primeiro app lê os dois, escreve os dois; depois base leve.
4. Testes obrigatórios: aparelho novo vazio, aparelho antigo com FAP, sync interrompido, restore backup antigo.
Até estes testes existirem, não publicar separação.
