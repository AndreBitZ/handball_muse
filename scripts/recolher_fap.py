#!/usr/bin/env python3
"""Recolha FAP oficial auditavel (etapa 5).

Autorizacao Andre 17 dez 2026: recolha completa automatica para Drive sem
revisao previa. Este script e o gate dessa automacao:
- falha de leitura/formato/parcial => codigo de saida nao-zero e NADA e
  escrito por cima da recolha/base anterior;
- divergencia interna FPA (boletim vs resultado) e guardada como esta e
  reportada, nunca corrigida por invencao;
- escrita atomica (temporario + fsync + replace), backup do anterior,
  checksum SHA-256, revisao e leitura de confirmacao (read-back).

Uso:
  python3 scripts/recolher_fap.py [config.json] [saida.json]
      [--base base_central.json] [--report relatorio.json] [--cutoff AAAA-MM-DD]
      [--sem-fotos]
Config por defeito: scripts/fap_config.json (competicoes/escaloes, sem dados
de equipas; a app publicada continua sem dados embebidos).
Plantel = acumulado dos boletins de jogos realizados, nao plantel inscrito.
Fotos: fotoUrl de cada atleta do plantel vem da pagina publica oficial
portal.fpa.pt/associado/<CIPA>/ (imagem si.fpa.pt/blob/obj_anexo/FOTO_CIPA/...),
uma vez por CIPA unico, ritmo respeitoso, sem login. Falha parcial de foto
nunca apaga fotoUrl conhecida da recolha/base anterior nem bloqueia a
recolha FAP; fica contada no relatorio (sem CIPA/URLs).
"""
import urllib.request, urllib.error, json, re, time, unicodedata, os, sys, datetime
import html as htmllib, hashlib, tempfile, shutil, copy
from collections import defaultdict

BASE = 'https://ws.fpa.pt/index.php/'
PLANTEL_NOTA = 'Plantel acumulado dos boletins de jogos realizados (convocadas pelo menos uma vez), nao plantel inscrito completo.'

def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0', 'Referer': 'https://portal.fpa.pt/'})
    return urllib.request.urlopen(req, timeout=40).read().decode('utf-8', 'ignore')

def getjson(path):
    return json.loads(get(BASE + path))

def sem_acentos(s):
    return ''.join(c for c in unicodedata.normalize('NFKD', s or '') if not unicodedata.combining(c))

def nome_curto(nome):
    parts = sem_acentos(nome).split()
    return (parts[0] + ' ' + parts[-1]) if len(parts) > 1 else (parts[0] if parts else '')

def checksum(data):
    raw = json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode('utf-8')
    return hashlib.sha256(raw).hexdigest()

def atomic_write_json(path, data, backup=True):
    """Escreve sem janela de ficheiro parcial; guarda backup do anterior."""
    path = os.path.abspath(path)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    backup_path = None
    if backup and os.path.exists(path):
        stamp = datetime.datetime.now().strftime('%Y%m%d_%H%M%S')
        backup_path = f'{path}.bak_{stamp}'
        shutil.copy2(path, backup_path)
    fd, tmp = tempfile.mkstemp(dir=os.path.dirname(path), prefix='.tmp_fap_', suffix='.json')
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=1)
            f.flush(); os.fsync(f.fileno())
        os.replace(tmp, path)
    except BaseException:
        if os.path.exists(tmp):
            os.unlink(tmp)
        raise
    # read-back: o que ficou em disco tem de reler e bater o checksum
    with open(path, encoding='utf-8') as f:
        back = json.load(f)
    if checksum(back) != checksum(data):
        raise IOError(f'read-back nao bate checksum: {path}')
    return backup_path

FOTO_RE = re.compile(r'https?://si\.fpa\.pt/blob/obj_anexo/FOTO_CIPA/[^\s"\'<>]+')

def parse_foto_url(html):
    """Foto oficial da pagina do associado; '' se a pagina nao expoe foto.
    Nunca inventa URL: so aceita o padrao si.fpa.pt/blob/obj_anexo/FOTO_CIPA/."""
    candidatos = []
    for bruto in FOTO_RE.findall(html or ''):
        url = htmllib.unescape(bruto).rstrip(').,;')
        if url not in candidatos:
            candidatos.append(url)
    return candidatos[0] if candidatos else ''

def fotos_anteriores(*fontes):
    """Mapa CIPA->fotoUrl conhecido de recolhas/bases anteriores (preservar)."""
    mapa = {}
    for fonte in fontes:
        if not isinstance(fonte, dict):
            continue
        fap = fonte.get('fap') if isinstance(fonte.get('fap'), dict) else fonte
        for esc in ((fap or {}).get('escaloes') or {}).values():
            for equipa in (esc or {}).get('equipas') or []:
                for atleta in equipa.get('plantel') or []:
                    if atleta.get('cipa') and atleta.get('fotoUrl'):
                        mapa[str(atleta['cipa'])] = atleta['fotoUrl']
    return mapa

def recolher_fotos(cipas, fetch_html=get, sleep=time.sleep, anteriores=None, log=print):
    """Uma pagina por CIPA unico. Devolve (mapa, stats sem CIPA/URLs).
    429/403 = paragem imediata (nao insistir); restantes ficam com a foto
    anterior conhecida ou '' e contam como nao tentadas."""
    anteriores = anteriores or {}
    mapa, stats = {}, {'pedidas': 0, 'comFoto': 0, 'semFoto': 0,
                       'falhas': 0, 'preservadas': 0, 'naoTentadas': 0}
    parar = False
    for i, cipa in enumerate(cipas):
        if parar:
            mapa[cipa] = anteriores.get(cipa, '')
            stats['naoTentadas'] += 1
            if mapa[cipa]:
                stats['preservadas'] += 1
            continue
        if i:
            sleep(0.35)
        stats['pedidas'] += 1
        try:
            url = parse_foto_url(fetch_html(f'https://portal.fpa.pt/associado/{cipa}/'))
        except urllib.error.HTTPError as e:
            stats['falhas'] += 1
            mapa[cipa] = anteriores.get(cipa, '')
            if mapa[cipa]:
                stats['preservadas'] += 1
            if e.code in (403, 429):
                parar = True
                log(f'fotos: HTTP {e.code}, paragem imediata sem insistir', flush=True)
            continue
        except Exception:
            stats['falhas'] += 1
            mapa[cipa] = anteriores.get(cipa, '')
            if mapa[cipa]:
                stats['preservadas'] += 1
            continue
        mapa[cipa] = url
        if url:
            stats['comFoto'] += 1
        else:
            stats['semFoto'] += 1
    return mapa, stats

def aplicar_fotos(out, mapa):
    for esc in (out.get('escaloes') or {}).values():
        for equipa in esc.get('equipas') or []:
            for atleta in equipa.get('plantel') or []:
                atleta['fotoUrl'] = mapa.get(str(atleta.get('cipa') or ''), '') or ''
    return out

def parse_boletim_html(html, expect_comp):
    comp_ok = expect_comp.split(' - ')[0] in html
    panes = {}
    for pane, key in [('team-a', 'casa'), ('team-b', 'fora')]:
        marker = f'bulletin__team-players js-module-tabs-pane" data-pane="{pane}"'
        rows = []
        if marker in html:
            block = html.split(marker)[1]
            block = re.split(r'bulletin__team', block)[0]
            for ch in block.split('module-table__row">')[1:]:
                cells = re.findall(r'<div>(.*?)</div>', ch, re.S)
                cells = [htmllib.unescape(re.sub(r'<[^>]+>', '', c)).strip() for c in cells]
                if len(cells) >= 4 and cells[0].isdigit() and cells[1].isdigit() and cells[2]:
                    rows.append({'numero': int(cells[0]), 'cipa': cells[1], 'nome': cells[2],
                                 'nomeCurto': nome_curto(cells[2]),
                                 'golos': int(cells[3]) if cells[3].isdigit() else 0,
                                 'amarelos': cells[4] if len(cells) > 4 else '',
                                 'exclusoes': sum(1 for c in cells[5:8] if c.upper() == 'X'),
                                 'desqualificacao': cells[8] if len(cells) > 8 else ''})
        panes[key] = rows
    return comp_ok, panes

def season_of(date):
    y,m=int(str(date)[:4]),int(str(date)[5:7]); start=y if m>=7 else y-1
    return f"{start}-{str(start+1)[2:]}"

def collect(escaloes, cutoff, fetch_json=getjson, fetch_html=get, sleep=time.sleep, log=print,
            anteriores=None, recolher_fotos_flag=True, fetch_foto_html=None):
    epoca = season_of(cutoff) if 'season_of' in globals() else ''
    out = {'epoca': epoca, 'fonte': 'FPA portal oficial (portal.fpa.pt / ws.fpa.pt)', 'actualizado': cutoff,
           'actualizadoEm': datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00', 'Z'),
           'plantelNota': PLANTEL_NOTA, 'escaloes': {}}
    falhas = []
    for esc, cfg in escaloes.items():
        try:
            results = fetch_json(f"getResultadosCalendario/{cfg['prova']}/{cfg['fase']}"); sleep(0.4)
            ranking = fetch_json(f"getClassificacoes/{cfg['prova']}/{cfg['fase']}"); sleep(0.4)
            if not isinstance(results, list) or not isinstance(ranking, list):
                raise ValueError('formato inesperado: resultados/classificacao nao sao listas')
        except Exception as e:
            falhas.append({'escalao': esc, 'jogo': None, 'erro': f'calendario/classificacao: {e}'})
            continue
        played = [r for r in results if r.get('JOG_DATA') and r['JOG_DATA'] <= cutoff
                  and str(r.get('JOG_GOLOS_CASA', '')).strip() != '' and str(r.get('JOG_GOLOS_FORA', '')).strip() != '']
        equipas = {}
        def equipa(nome, logo):
            if nome not in equipas:
                equipas[nome] = {'nome': nome, 'logoUrl': logo or '', 'plantelTipo': 'acumulado_boletins', 'plantelMap': {}}
            if logo and not equipas[nome]['logoUrl']:
                equipas[nome]['logoUrl'] = logo
            return equipas[nome]
        jogos = []
        calendario = []
        for r in sorted([x for x in results if x.get('JOG_DATA')], key=lambda x:(x['JOG_DATA'], str(x.get('JOG_HORA') or ''), str(x.get('ID_PROVA_JOGO')))):
            casa_f, fora_f = r['EQUIPA_CASA'].strip(), r['EQUIPA_FORA'].strip()
            equipa(casa_f, r.get('URL_EMBLEMA_CASA')); equipa(fora_f, r.get('URL_EMBLEMA_FORA'))
            calendario.append({'id':r.get('ID_PROVA_JOGO'),'jogoNum':r.get('JOG_NUM_JOGO'),
                'jornada':'J%02d'%int(r['PJO_NUM_JORNADA']) if str(r.get('PJO_NUM_JORNADA') or '').isdigit() else '',
                'data':r['JOG_DATA'],'hora':r.get('JOG_HORA'),'casa':casa_f,'fora':fora_f,
                'recinto':r.get('REC_NOME'),'logoCasa':r.get('URL_EMBLEMA_CASA') or '',
                'logoFora':r.get('URL_EMBLEMA_FORA') or '',
                'golosCasa':int(r['JOG_GOLOS_CASA']) if str(r.get('JOG_GOLOS_CASA','')).strip().isdigit() else None,
                'golosFora':int(r['JOG_GOLOS_FORA']) if str(r.get('JOG_GOLOS_FORA','')).strip().isdigit() else None})
        for r in sorted(played, key=lambda x: (int(x['PJO_NUM_JORNADA']), x['JOG_DATA'], x['ID_PROVA_JOGO'])):
            casa, fora = r['EQUIPA_CASA'].strip(), r['EQUIPA_FORA'].strip()
            equipa(casa, r.get('URL_EMBLEMA_CASA')); equipa(fora, r.get('URL_EMBLEMA_FORA'))
            gid = r['ID_PROVA_JOGO']
            try:
                comp_ok, panes = parse_boletim_html(fetch_html(f'https://portal.fpa.pt/jogo/{gid}/'), cfg['competicao'])
            except Exception as e:
                comp_ok, panes = False, {'casa': [], 'fora': []}
                falhas.append({'escalao': esc, 'jogo': gid, 'erro': str(e)})
            if not comp_ok or not panes['casa'] or not panes['fora']:
                falhas.append({'escalao': esc, 'jogo': gid,
                               'erro': f"boletim incompleto comp_ok={comp_ok} casa={len(panes['casa'])} fora={len(panes['fora'])}"})
            jogos.append({'id': gid, 'jogoNum': r.get('JOG_NUM_JOGO'), 'jornada': 'J%02d' % int(r['PJO_NUM_JORNADA']),
                'data': r['JOG_DATA'], 'hora': r.get('JOG_HORA'), 'casa': casa, 'fora': fora,
                'golosCasa': int(r['JOG_GOLOS_CASA']), 'golosFora': int(r['JOG_GOLOS_FORA']),
                'recinto': r.get('REC_NOME'), 'boletim': panes,
                'boletimUrl': f'https://si.fpa.pt/fap_sa/usrpck_print.print_boletim?p_sessao=1&P_ID_PROVA_JOGO={gid}&p_layout=P300632'})
            for side, team in [('casa', casa), ('fora', fora)]:
                pm = equipas[team]['plantelMap']
                for p in panes[side]:
                    key = p['cipa'] or (team + str(p['numero']) + p['nome'])
                    if key not in pm:
                        pm[key] = {'numero': p['numero'], 'cipa': p['cipa'], 'nome': p['nome'],
                                   'nomeCurto': p['nomeCurto'], 'golosFAP': 0, 'jogosFAP': 0}
                    pm[key]['numero'] = p['numero']; pm[key]['golosFAP'] += p['golos']; pm[key]['jogosFAP'] += 1
            sleep(0.35)
        for row in ranking:
            equipa(row['CLU_NOME'].strip(), row.get('URL_EMBLEMA') or '')
        eq_list = []
        for nome in sorted(equipas):
            e = equipas[nome]
            eq_list.append({'nome': nome, 'logoUrl': e['logoUrl'], 'plantelTipo': 'acumulado_boletins',
                            'plantel': sorted(e['plantelMap'].values(), key=lambda p: p['numero'])})
        try:
            classificacao = [{'posicao': int(r['PEQ_CLASS_CLASSIFICACAO']), 'equipa': r['CLU_NOME'].strip(),
                'pontos': int(r['PEQ_CLASS_PONTOS']), 'jogos': int(r['PEQ_CLASS_NUMERO_JOGOS']),
                'vitorias': int(r['PEQ_CLASS_NUMERO_VITORIAS']), 'empates': int(r['PEQ_CLASS_NUMERO_EMPATES']),
                'derrotas': int(r['PEQ_CLASS_NUMERO_DERROTAS']), 'golosMarcados': int(r['PEQ_CLASS_GOLOS_MARCADOS']),
                'golosSofridos': int(r['PEQ_CLASS_GOLOS_SOFRIDOS'])} for r in ranking]
        except Exception as e:
            falhas.append({'escalao': esc, 'jogo': None, 'erro': f'classificacao formato: {e}'})
            classificacao = []
        out['escaloes'][esc] = {'competicao': cfg['competicao'], 'prova': cfg['prova'], 'fase': cfg['fase'],
            'zona': cfg['zona'], 'epoca': epoca, 'label': cfg.get('label', esc), 'plantelNota': PLANTEL_NOTA,
            'equipas': eq_list, 'jogos': jogos, 'calendario': calendario, 'classificacao': classificacao}
        log(esc, 'equipas', len(eq_list), 'jogos', len(jogos),
            'atletas', sum(len(e['plantel']) for e in eq_list), flush=True)
    # Fotos depois dos plantéis: CIPA unico uma vez (atleta em dois escaloes
    # nao pede duas vezes). Falha de foto nao fecha o gate FAP nem apaga
    # fotoUrl anterior; sem recolha (--sem-fotos) preserva as anteriores.
    cipas, vistos = [], set()
    for esc in out['escaloes'].values():
        for equipa in esc.get('equipas') or []:
            for atleta in equipa.get('plantel') or []:
                cipa = str(atleta.get('cipa') or '')
                if cipa and cipa not in vistos:
                    vistos.add(cipa); cipas.append(cipa)
    if recolher_fotos_flag and cipas:
        mapa, stats = recolher_fotos(cipas, fetch_html=fetch_foto_html or fetch_html,
                                     sleep=sleep, anteriores=anteriores or {}, log=log)
    else:
        mapa = {c: (anteriores or {}).get(c, '') for c in cipas}
        stats = {'pedidas': 0, 'comFoto': sum(1 for c in cipas if mapa[c]),
                 'semFoto': sum(1 for c in cipas if not mapa[c]),
                 'falhas': 0, 'preservadas': sum(1 for c in cipas if mapa[c]),
                 'naoTentadas': len(cipas)}
    aplicar_fotos(out, mapa)
    stats['cipaUnicos'] = len(cipas)
    out['fotos'] = stats
    log('fotos', stats, flush=True)
    out['validacao'] = validate(out, escaloes, falhas)
    return out

def validate(out, escaloes, falhas=None):
    """Gate: bloqueante = parcial/formato. Divergencia interna FPA nao bloqueia."""
    falhas = list(falhas or [])
    bloqueantes = [f"{f['escalao']}/{f.get('jogo')}: {f['erro']}" for f in falhas]
    divergencias, contagens = [], {}
    for esc in escaloes:
        data = (out.get('escaloes') or {}).get(esc)
        if not data:
            bloqueantes.append(f'{esc}: escalao em falta na recolha'); continue
        equipas, jogos, clas = data.get('equipas') or [], data.get('jogos') or [], data.get('classificacao') or []
        if not equipas: bloqueantes.append(f'{esc}: zero equipas')
        if not jogos: bloqueantes.append(f'{esc}: zero jogos realizados')
        if not clas: bloqueantes.append(f'{esc}: classificacao vazia')
        if len(clas) != len(equipas):
            bloqueantes.append(f'{esc}: classificacao {len(clas)} != equipas {len(equipas)}')
        ids = [j.get('id') for j in jogos]
        if len(ids) != len(set(ids)): bloqueantes.append(f'{esc}: ids de jogo duplicados')
        for e in equipas:
            if not e.get('plantel'):
                bloqueantes.append(f"{esc}: plantel acumulado vazio em {e.get('nome')}")
        for j in jogos:
            b = j.get('boletim') or {}
            if not b.get('casa') or not b.get('fora'):
                bloqueantes.append(f"{esc}/{j.get('id')}: boletim vazio")
                continue
            sc = sum(p['golos'] for p in b['casa']); sf = sum(p['golos'] for p in b['fora'])
            if sc != j['golosCasa'] or sf != j['golosFora']:
                divergencias.append({'escalao': esc, 'jornada': j['jornada'], 'casa': j['casa'], 'fora': j['fora'],
                    'oficial': [j['golosCasa'], j['golosFora']], 'boletim': [sc, sf],
                    'nota': 'divergencia interna FPA guardada como esta, sem correccao inventada'})
        plantel = [a for e in equipas for a in (e.get('plantel') or [])]
        contagens[esc] = {'equipas': len(equipas), 'jogos': len(jogos), 'boletins': len(jogos),
            'atletas': len(plantel), 'calendario': len(data.get('calendario') or []), 'futuros': sum(1 for j in (data.get('calendario') or []) if j.get('golosCasa') is None),
            'classificacao': len(clas),
            'logos': sum(1 for e in equipas if e.get('logoUrl')),
            'fotos': sum(1 for a in plantel if a.get('fotoUrl')),
            'semFoto': sum(1 for a in plantel if not a.get('fotoUrl'))}
    return {'ok': not bloqueantes, 'bloqueantes': bloqueantes, 'falhasLeitura': falhas,
            'divergenciasBoletimResultado': divergencias, 'contagens': contagens,
            'plantelNota': PLANTEL_NOTA}

def merge_into_base(base, fap):
    """Funde bloco FAP na base central preservando jogos/eventos/atletas/treinos/prefs."""
    if not (fap.get('validacao') or {}).get('ok'):
        raise ValueError('gate FAP fechado: recolha parcial nao entra na base')
    new = copy.deepcopy(base)
    old_fap = new.get('fap') or {}
    escaloes = copy.deepcopy(fap.get('escaloes') or {})
    # Defesa final: fotoUrl conhecida nunca e apagada por recolha parcial.
    anteriores = fotos_anteriores(old_fap)
    for esc in escaloes.values():
        for equipa in esc.get('equipas') or []:
            for atleta in equipa.get('plantel') or []:
                if not atleta.get('fotoUrl') and anteriores.get(str(atleta.get('cipa') or '')):
                    atleta['fotoUrl'] = anteriores[str(atleta['cipa'])]
    new['fap'] = {**old_fap, 'fonte': fap.get('fonte'),
                  # Timestamp (nao so a data): recolha no mesmo dia tem de
                  # ganhar a escolha FAP local/remoto da app sem regressao.
                  'actualizado': fap.get('actualizadoEm') or fap.get('actualizado'),
                  'dataRecolha': fap.get('actualizado'), 'epoca': fap.get('epoca'),
                  'plantelNota': PLANTEL_NOTA, 'escaloes': escaloes,
                  'fotos': fap.get('fotos'),
                  'validacao': fap.get('validacao'), 'checksum': checksum(escaloes)}
    new['revision'] = int(new.get('revision') or 0) + 1
    new['updatedAt'] = datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00', 'Z')
    payload = {k: v for k, v in new.items() if k != 'checksum'}
    new['checksum'] = checksum(payload)
    return new

def report_of(out, extra=None):
    v = out.get('validacao') or {}
    rep = {'actualizado': out.get('actualizado'), 'ok': bool(v.get('ok')),
           'contagens': v.get('contagens') or {}, 'fotos': out.get('fotos') or {},
           'bloqueantes': v.get('bloqueantes') or [],
           'divergencias': v.get('divergenciasBoletimResultado') or [],
           'checksumEscaloes': checksum(out.get('escaloes') or {}),
           'plantelNota': PLANTEL_NOTA}
    if extra: rep.update(extra)
    return rep

def main(argv=None):
    argv = list(sys.argv[1:] if argv is None else argv)
    opts, pos = {}, []
    i = 0
    while i < len(argv):
        if argv[i] in ('--base', '--report', '--cutoff') and i + 1 < len(argv):
            opts[argv[i][2:]] = argv[i + 1]; i += 2
        elif argv[i] == '--sem-fotos':
            opts['sem_fotos'] = True; i += 1
        else:
            pos.append(argv[i]); i += 1
    here = os.path.dirname(os.path.abspath(__file__))
    config_path = pos[0] if pos else os.environ.get('FAP_CONFIG') or os.path.join(here, 'fap_config.json')
    output_path = pos[1] if len(pos) > 1 else os.path.expanduser('~/workspace/handball-fap/fap_zona2.json')
    cutoff = opts.get('cutoff') or os.environ.get('FAP_CUTOFF') or datetime.date.today().isoformat()
    if not os.path.exists(config_path):
        print(f'ERRO: config FAP em falta: {config_path}. Nada recolhido.'); return 2
    try:
        escaloes = json.load(open(config_path, encoding='utf-8'))
        if not isinstance(escaloes, dict) or not escaloes:
            raise ValueError('config sem escaloes')
        for esc, cfg in escaloes.items():
            for k in ('competicao', 'prova', 'fase', 'zona'):
                if k not in cfg: raise ValueError(f'config {esc} sem {k}')
    except Exception as e:
        print(f'ERRO config FAP: {e}. Nada recolhido.'); return 2
    anteriores = {}
    for caminho in (output_path, opts.get('base')):
        if caminho and os.path.exists(caminho):
            try:
                with open(caminho, encoding='utf-8') as f:
                    anteriores.update(fotos_anteriores(json.load(f)))
            except Exception:
                pass  # anterior ilegivel nao bloqueia; gate decide o resto
    out = collect(escaloes, cutoff, anteriores=anteriores,
                  recolher_fotos_flag=not opts.get('sem_fotos'))
    rep = report_of(out)
    if not rep['ok']:
        print('GATE FAP FECHADO: recolha parcial/formato. Nada escrito por cima do anterior.')
        for b in rep['bloqueantes']: print(' BLOQUEANTE:', b)
        if opts.get('report'):
            atomic_write_json(opts['report'], rep, backup=False)
        return 3
    backup = atomic_write_json(output_path, out)
    rep['saida'] = output_path; rep['backupAnterior'] = backup
    if opts.get('base'):
        with open(opts['base'], encoding='utf-8') as f:
            base = json.load(f)
        merged = merge_into_base(base, out)
        rep['backupBase'] = atomic_write_json(opts['base'], merged)
        with open(opts['base'], encoding='utf-8') as f:
            back = json.load(f)
        if back.get('revision') != merged['revision'] or back.get('checksum') != merged['checksum']:
            print('ERRO read-back base: revisao/checksum nao batem.'); return 4
        rep['revisaoBase'] = merged['revision']
        rep['jogosBase'] = len(merged.get('games') or [])
        rep['eventosBase'] = sum(len(g.get('events') or []) for g in merged.get('games') or [])
    if opts.get('report'):
        atomic_write_json(opts['report'], rep, backup=False)
    print(json.dumps(rep, ensure_ascii=False, indent=1))
    print('NOTA: planteis acumulados dos boletins; divergencias internas FPA guardadas como estao.')
    return 0

if __name__ == '__main__':
    sys.exit(main())
