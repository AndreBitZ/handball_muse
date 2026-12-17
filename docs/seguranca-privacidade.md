# Segurança e privacidade — etapa 6 (v8.9.0)

- Nomes/texto de Drive, FAP, backup e sessão são escapados em HTML e
  atributos; URLs só http/https (`javascript:`/`data:` caem). Sem handlers
  inline gerados: navegação por `data-action` delegado. CSP em meta bloqueia
  script inline e objectos; estilos inline continuam permitidos por desenho.
- Client ID e API key nunca são repostos visíveis. Campos nascem vazios,
  mostram só configurado/por configurar, substituir é colar valor novo e
  apagar é botão próprio com dupla confirmação. Rotação da API key só por
  ordem do André; esta etapa não rodou a chave.
- Vídeo nunca fica na Drive como invariante: guardar, importar sessão,
  fundir e restaurar removem links Drive/docs e URLs inválidos. Fontes:
  YouTube com desfasamento ou MP4 local sem upload.
- Jovens/Sub18: fotos desligadas por defeito e ligáveis em Definições
  (sénior ligável/desligável em separado). Sem partilha nova a partir da
  app; privacidade YouTube não é verificada pela app e é assinalada;
  tracking jovem só anónimo por equipa salvo prova e autorização.
- Apagar atleta: dupla confirmação, tombstone `deletedAtletas` sincronizado
  em base central e fragmentos, remove identidade/foto/objectivos e limpa
  nome/CIPA de eventos, plantéis e treinos. Resultados e totais de equipa
  ficam. Retenção: backups antigos, fragmentos órfãos e a fonte oficial FAP
  fora da app não são apagados por este botão; tombstone impede regresso na
  base da app, mas apagar cópias históricas exige rotação/limpeza separada
  aprovada. CIPA continua oculto no ecrã; ano de nascimento é o máximo na
  cópia sincronizada.
