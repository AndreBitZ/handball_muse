---
name: verificacao-ponta-a-ponta
description: Verificar handball_muse ponta a ponta sem pôr dados reais em risco — actualização/rodapé JS, Safari iPad/Mac, TESTE ao vivo, sincronização simulada e segunda sincronização, vídeo/cortes e metas de performance. Usar antes de declarar uma versão aplicada ou depois de defeito de actualização, sync, vídeo ou lentidão.
---

# Verificação ponta a ponta — handball_muse

Objectivo: provar o caminho que André usa, não só funções isoladas. Separar sempre três níveis de prova: **código/testes simulados**, **ficheiros publicados/Pages** e **aparelho de André**. Verde num nível não prova os seguintes.

## Regras de segurança

- Nunca apagar dados do Safari/site, nunca limpar a base para “testar”, nunca sincronizar uma base vazia/paralela sobre a real.
- Testes automáticos usam apenas dados sintéticos genéricos (Equipa A/B, Atleta A/B), sem nomes, CIPA, fotos, credenciais, links privados ou vídeo real.
- No aparelho, registo experimental só em jogo **TESTE**. Sync real só depois de inventário/contagens coerentes; segunda sync deve escrever **0 fragmentos**.
- Vídeo experimental: cópia local curta ou jogo terminado já existente, sem apagar link/cortes reais; exportar um clip curto antes de uma lista completa. Nvidia só com consentimento da execução e nunca frames de menores/identificáveis sem autorização clara.
- Se houver rate limit/429, parar refrescos e sondagens; esperar e reabrir uma vez. Não transformar verificação em loop.

## 1. Automatizado, antes de publicar

```bash
npm run verificar:ponta-a-ponta
npm run qualidade:completa
```

A primeira rotina mede e valida, com fixture sintética:

1. contratos de jogo/evento/store e TESTE fora de estatísticas/derivados;
2. fragmentos → manifesto → reconstrução → segunda passagem com 0 alterações;
3. pós-jogo/vídeo: janela do evento, patch e merge sem ressuscitar apagados;
4. xG/estatística do evento sintético;
5. rodapé JS, precache versionado, guardas anti-loop de actualização e abas Vídeo/Cortes/Rever/Exportar/Avançado;
6. orçamentos de tamanho e tempos sintéticos abaixo.

Falha em qualquer ponto bloqueia declarar a versão pronta. JSDOM/Node não prova Safari, OAuth/Picker, Drive real, MP4/MediaRecorder, YouTube nem fluidez no iPad.

## 2. Publicado

- Confirmar commit e `APP_VERSION` relidos no GitHub.
- Confirmar que Pages serve a mesma versão quando a leitura expuser rodapé/asset; crawl antigo não é prova nem defeito por si só.
- Nomear sempre o rodapé exacto a confirmar, por exemplo `vX.Y.Z (JS)`.

## 3. Aparelho — uma passagem acumulada

Não empilhar pedidos por versão. Na segunda abertura, sem apagar dados do Safari:

### iPad e Mac

- [ ] Rodapé exacto da versão nova nos dois.
- [ ] Hoje abre, dados/contagens intactos, sem loop de refresh.
- [ ] Equipas → equipa → atleta e uma GR abrem sem ecrã errado.
- [ ] Popup opaco e legível; fechar devolve foco/estado coerente.

### iPad — TESTE

- [ ] Criar/abrir TESTE com equipas/plantéis reais do fim de semana.
- [ ] Portrait e landscape: dois plantéis lado a lado, Em campo/Banco, substituição Entrar → quem sai, GR marcada.
- [ ] Registar golo, defesa, perda, Bloco Sofrido e Roubo Sofrido; marcador, evento, mapa e leitura concordam.
- [ ] Iniciar/Pausar/Retomar/Fim da 1.ª parte/Fim do jogo com os nomes exactos; reabrir a meio retoma o mesmo TESTE.
- [ ] Apagar TESTE no fim só se André quiser; nunca apagar jogo real para verificar.

### Sync

- [ ] Antes: contagens jogos/eventos e revisão visíveis/coerentes.
- [ ] Sincronizar uma vez; resultado sem conflito nem base paralela.
- [ ] Sincronizar segunda vez sem alterações: **0 fragmentos escritos**.
- [ ] Jogo conhecido continua correcto (na prova acumulada actual: Garrett Lusitano 18–40 depois de sincronizar).

### Mac → iPad — vídeo

- [ ] Vídeo por abas Vídeo/Cortes/Rever/Exportar/Avançado, um painel de cada vez e Próximo passo coerente.
- [ ] Gerar cortes automáticos de um jogo terminado; rever/confirmar um corte.
- [ ] Exportar um MP4 curto no Safari do Mac e abrir o ficheiro.
- [ ] Sincronizar só metadados; no iPad abrir Exportar/Minha selecção e o timestamp/corte.
- [ ] Nvidia, se testada: ponte local activa, teste dentro da ponte, chave só no Terminal.

## Metas de performance

Metas de aparelho são limites de aceitação para medir, não promessas já provadas:

| Medida | Meta |
|---|---:|
| Segunda abertura até Hoje utilizável, dados locais | ≤ 3 s |
| Toque em atleta/resultado até estado visível | ≤ 200 ms percebidos, sem toque perdido |
| Render Recolha sintético 200 eventos, 16+16 (JSDOM) | mediana < 80 ms; nós < 1500; escondidos < 150 |
| Troca de aba/painel Vídeo | ≤ 500 ms percebidos |
| Segunda sync sem alterações | 0 fragmentos; sem precache/refresh em massa |
| Sondagem de versão automática | no máximo 1 por 6 h; backoff em 429/403/503 |
| App / JS / CSS / precache / index | ≤ 2,10 MB / 1,87 MB / 161,5 KB / 2,09 MB / 32 KB |

Registar aparelho, versão, rede, tempo e resultado. Se uma meta falhar, optimizar com medição antes/depois; não baixar a meta para esconder regressão.

## Relatório

Responder frio e curto: **provado**, **parcial**, **não provado**, defeito encontrado e correcção. Nunca dizer “totalmente aplicado” com CI remoto, Pages ou aparelho por provar.
