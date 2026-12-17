#!/usr/bin/env python3
"""Testes etapa 5: recolha/validação/merge FAP com fixtures, sem rede nem Drive."""
import json, os, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import recolher_fap as rf

n = 0
def check(name, cond):
    global n
    assert cond, name
    n += 1; print('ok -', name)

CFG = {'senior': {'competicao': 'PO10 - Liga', 'prova': 1, 'fase': 2, 'zona': 'Zona 2', 'label': 'Senior Feminino'}}

def boletim_html(golos_casa=2, golos_fora=1, comp='PO10'):
    def rows(golos, base):
        return ''.join(
            f'<div class="module-table__row"><div>{i+1}</div><div>{base+i}</div>'
            f'<div>Jogadora Teste{i}</div><div>{golos if i == 0 else 0}</div><div></div>'
            f'<div></div><div></div><div></div><div></div></div>' for i in range(3))
    return (f'{comp} bulletin__team-players js-module-tabs-pane" data-pane="team-a">{rows(golos_casa, 100)}'
            f'bulletin__team bulletin__team-players js-module-tabs-pane" data-pane="team-b">{rows(golos_fora, 200)}bulletin__team')

RESULTS = [{'PJO_NUM_JORNADA': 1, 'JOG_DATA': '2026-12-01', 'JOG_HORA': '20:00', 'ID_PROVA_JOGO': 42,
            'JOG_NUM_JOGO': 7, 'EQUIPA_CASA': 'Equipa A', 'EQUIPA_FORA': 'Equipa B',
            'JOG_GOLOS_CASA': '2', 'JOG_GOLOS_FORA': '1', 'REC_NOME': 'Pavilhao',
            'URL_EMBLEMA_CASA': 'https://x/a.png', 'URL_EMBLEMA_FORA': 'https://x/b.png'}]
RANKING = [
    {'CLU_NOME': 'Equipa A', 'URL_EMBLEMA': 'https://x/a.png', 'PEQ_CLASS_CLASSIFICACAO': '1',
     'PEQ_CLASS_PONTOS': '3', 'PEQ_CLASS_NUMERO_JOGOS': '1', 'PEQ_CLASS_NUMERO_VITORIAS': '1',
     'PEQ_CLASS_NUMERO_EMPATES': '0', 'PEQ_CLASS_NUMERO_DERROTAS': '0',
     'PEQ_CLASS_GOLOS_MARCADOS': '2', 'PEQ_CLASS_GOLOS_SOFRIDOS': '1'},
    {'CLU_NOME': 'Equipa B', 'URL_EMBLEMA': 'https://x/b.png', 'PEQ_CLASS_CLASSIFICACAO': '2',
     'PEQ_CLASS_PONTOS': '1', 'PEQ_CLASS_NUMERO_JOGOS': '1', 'PEQ_CLASS_NUMERO_VITORIAS': '0',
     'PEQ_CLASS_NUMERO_EMPATES': '0', 'PEQ_CLASS_NUMERO_DERROTAS': '1',
     'PEQ_CLASS_GOLOS_MARCADOS': '1', 'PEQ_CLASS_GOLOS_SOFRIDOS': '2'}]

def fetch_json_ok(path):
    return RESULTS if 'Resultados' in path else RANKING

# 1. Recolha completa valida e conta
out = rf.collect(CFG, '2026-12-17', fetch_json=fetch_json_ok,
                 fetch_html=lambda url: boletim_html(), sleep=lambda s: None, log=lambda *a, **k: None)
check('recolha completa ok', out['validacao']['ok'] is True)
check('contagens equipas/jogos/atletas/logos/fotos',
      out['validacao']['contagens']['senior'] == {'equipas': 2, 'jogos': 1, 'boletins': 1,
                                                  'atletas': 6, 'calendario': 1, 'futuros': 0, 'classificacao': 2, 'logos': 2,
                                                  'fotos': 0, 'semFoto': 6})
check('fotoUrl presente mesmo sem foto', all(
    'fotoUrl' in a for e in out['escaloes']['senior']['equipas'] for a in e['plantel']))
check('plantel rotulado acumulado',
      out['escaloes']['senior']['equipas'][0]['plantelTipo'] == 'acumulado_boletins'
      and 'acumulado' in out['plantelNota'])

# 2. Divergencia interna FPA: guardada/reportada, nao bloqueia nem corrige
out_div = rf.collect(CFG, '2026-12-17', fetch_json=fetch_json_ok,
                     fetch_html=lambda url: boletim_html(golos_casa=3),
                     sleep=lambda s: None, log=lambda *a, **k: None)
check('divergencia boletim/resultado reportada sem bloquear',
      out_div['validacao']['ok'] is True
      and len(out_div['validacao']['divergenciasBoletimResultado']) == 1
      and out_div['escaloes']['senior']['jogos'][0]['golosCasa'] == 2)

# 3. Parcial/formato bloqueia: boletim vazio e calendario partido
out_vazio = rf.collect(CFG, '2026-12-17', fetch_json=fetch_json_ok,
                       fetch_html=lambda url: 'PO10 sem boletim',
                       sleep=lambda s: None, log=lambda *a, **k: None)
check('boletim vazio fecha gate', out_vazio['validacao']['ok'] is False and out_vazio['validacao']['bloqueantes'])
def fetch_json_erro(path):
    raise OSError('portal mudou')
out_erro = rf.collect(CFG, '2026-12-17', fetch_json=fetch_json_erro,
                      fetch_html=lambda url: boletim_html(), sleep=lambda s: None, log=lambda *a, **k: None)
check('falha calendario fecha gate', out_erro['validacao']['ok'] is False)

# 4. Merge preserva base, sobe revisao, checksum; parcial recusado
base = {'revision': 34, 'games': [{'id': 'g1', 'events': [{'id': 'e1'}]}],
        'athletes': [{'cipa': 'x'}], 'treinos': [{'id': 't1'}],
        'fap': {'equipas': {'A|Senior': {}}, 'atletas': {'A': {}}}}
merged = rf.merge_into_base(base, out)
check('merge preserva jogos/eventos/atletas/treinos',
      merged['games'] == base['games'] and merged['athletes'] == base['athletes']
      and merged['treinos'] == base['treinos'])
check('merge preserva fap equipas/atletas antigos',
      merged['fap']['equipas'] == base['fap']['equipas'] and merged['fap']['atletas'] == base['fap']['atletas'])
check('merge revisao+1 e checksum', merged['revision'] == 35 and len(merged['checksum']) == 64
      and len(merged['fap']['checksum']) == 64)
try:
    rf.merge_into_base(base, out_vazio); recusou = False
except ValueError:
    recusou = True
check('merge parcial recusado', recusou)

# 5. Escrita atomica com backup e read-back; gate nao sobrescreve anterior
with tempfile.TemporaryDirectory() as d:
    p = os.path.join(d, 'fap.json')
    rf.atomic_write_json(p, {'v': 1})
    bak = rf.atomic_write_json(p, {'v': 2})
    check('escrita atomica backup+readback',
          json.load(open(p)) == {'v': 2} and bak and json.load(open(bak)) == {'v': 1})
    # main com config invalida: saida nao-zero, ficheiro anterior intacto
    cfg_bad = os.path.join(d, 'bad.json'); json.dump({'senior': {}}, open(cfg_bad, 'w'))
    rc = rf.main([cfg_bad, p])
    check('config invalida exit nao-zero sem sobrescrever', rc == 2 and json.load(open(p)) == {'v': 2})

# 6. Config do repo: competicoes/escaloes oficiais, sem equipas
cfg_repo = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fap_config.json')))
check('config repo PO10/PO12 Zona 2',
      cfg_repo['senior']['prova'] == 10025 and cfg_repo['senior']['fase'] == 28409
      and cfg_repo['sub18']['prova'] == 10026 and cfg_repo['sub18']['fase'] == 28125)

# 7. Fotos FPA: extraccao estrita, CIPA unico, falha parcial preserva
FOTO = 'https://si.fpa.pt/blob/obj_anexo/FOTO_CIPA/123_456.PNG'
check('parse foto oficial', rf.parse_foto_url(f'<img src="{FOTO}">') == FOTO)
check('parse sem foto nao inventa', rf.parse_foto_url('<img src="https://x/background-player.png">') == '')
def fetch_foto(url):
    if url.endswith('/100/'):
        return f'<img src="{FOTO}">'
    if url.endswith('/101/'):
        raise OSError('falha parcial')
    return 'sem foto'
out_fotos = rf.collect(CFG, '2026-12-17', fetch_json=fetch_json_ok,
                       fetch_html=lambda url: boletim_html(), fetch_foto_html=fetch_foto,
                       anteriores={'101': 'https://si.fpa.pt/blob/obj_anexo/FOTO_CIPA/antiga.PNG'},
                       sleep=lambda s: None, log=lambda *a, **k: None)
plantel_fotos = {a['cipa']: a['fotoUrl'] for e in out_fotos['escaloes']['senior']['equipas']
                 for a in e['plantel']}
check('foto recolhida + anterior preservada em falha + sem foto vazia',
      plantel_fotos['100'] == FOTO and plantel_fotos['101'].endswith('antiga.PNG')
      and plantel_fotos['102'] == '' and out_fotos['validacao']['ok'] is True)
check('stats fotos sem CIPA/URLs',
      out_fotos['fotos']['cipaUnicos'] == 6 and out_fotos['fotos']['falhas'] == 1
      and out_fotos['fotos']['preservadas'] == 1)
import urllib.error
def fetch_429(url):
    raise urllib.error.HTTPError(url, 429, 'rate', None, None)
mapa429, stats429 = rf.recolher_fotos(['1', '2', '3'], fetch_html=fetch_429,
                                      sleep=lambda s: None, log=lambda *a, **k: None)
check('429 para sem insistir', stats429['pedidas'] == 1 and stats429['naoTentadas'] == 2)
# merge nao apaga foto conhecida mesmo se recolha vier sem ela
base_foto = {'revision': 1, 'games': [], 'fap': {'escaloes': {'senior': {'equipas': [
    {'nome': 'Equipa A', 'plantel': [{'cipa': '100', 'fotoUrl': FOTO}]}]}}}}
merged_foto = rf.merge_into_base(base_foto, out)
check('merge preserva fotoUrl anterior', any(
    a.get('fotoUrl') == FOTO for e in merged_foto['fap']['escaloes']['senior']['equipas']
    for a in e['plantel'] if a['cipa'] == '100'))

print(f'{n}/{n} testes recolha FAP OK')
