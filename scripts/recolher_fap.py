#!/usr/bin/env python3
"""Recolha FAP oficial (portal/ws FPA) para JSON local. Nao escreve na Drive.
Uso: python3 scripts/recolher_fap.py <config.json> [saida.json]
Config: {"senior":{"competicao":"...","prova":0,"fase":0,"zona":"...","label":"..."}, ...}
Dados so da fonte oficial; divergencias boletim/resultado sao reportadas, nunca corrigidas.
"""
import urllib.request, json, re, time, unicodedata, os, sys, datetime, html as htmllib
from collections import defaultdict

BASE='https://ws.fpa.pt/index.php/'
def get(url):
    req=urllib.request.Request(url, headers={'User-Agent':'Mozilla/5.0','Referer':'https://portal.fpa.pt/'})
    return urllib.request.urlopen(req, timeout=40).read().decode('utf-8','ignore')
def getjson(path):
    return json.loads(get(BASE+path))
def sem_acentos(s):
    return ''.join(c for c in unicodedata.normalize('NFKD',s or '') if not unicodedata.combining(c))
def nome_curto(nome):
    parts=sem_acentos(nome).split()
    return (parts[0]+' '+parts[-1]) if len(parts)>1 else (parts[0] if parts else '')

# Configuracao fora do codigo da app: ficheiro JSON com escaloes/prova/fase.
# Exemplo em docs/recolha-fap-automatica.md. Sem config, nao inventa dados.
CONFIG_PATH=sys.argv[1] if len(sys.argv)>1 else os.environ.get("FAP_CONFIG","")
OUTPUT_PATH=sys.argv[2] if len(sys.argv)>2 else os.path.expanduser("~/workspace/handball-fap/fap_zona2.json")
CUTOFF=os.environ.get("FAP_CUTOFF", datetime.date.today().isoformat())
if not CONFIG_PATH or not os.path.exists(CONFIG_PATH):
    print("ERRO: indica ficheiro de configuracao FAP (argv1 ou FAP_CONFIG). Nada recolhido."); sys.exit(2)
ESCALOES=json.load(open(CONFIG_PATH))

def parse_boletim(game_id, expect_comp):
    html=get(f'https://portal.fpa.pt/jogo/{game_id}/')
    # verify competition on page
    comp_ok = expect_comp.split(' - ')[0] in html
    panes={}
    for pane,key in [('team-a','casa'),('team-b','fora')]:
        marker=f'bulletin__team-players js-module-tabs-pane" data-pane="{pane}"'
        rows=[]
        if marker in html:
            block=html.split(marker)[1]
            block=re.split(r'bulletin__team',block)[0]
            for ch in block.split('module-table__row">')[1:]:
                cells=re.findall(r'<div>(.*?)</div>', ch, re.S)
                cells=[htmllib.unescape(re.sub(r'<[^>]+>','',c)).strip() for c in cells]
                if len(cells)>=4 and cells[0].isdigit() and cells[1].isdigit() and cells[2]:
                    rows.append({'numero':int(cells[0]),'cipa':cells[1],'nome':cells[2],
                                 'nomeCurto':nome_curto(cells[2]),
                                 'golos':int(cells[3]) if cells[3].isdigit() else 0,
                                 'amarelos':cells[4] if len(cells)>4 else '',
                                 'exclusoes':sum(1 for c in cells[5:8] if c.upper()=='X'),
                                 'desqualificacao':cells[8] if len(cells)>8 else ''})
        panes[key]=rows
    return comp_ok, panes

out={'fonte':'FPA portal oficial (portal.fpa.pt / ws.fpa.pt)','actualizado':CUTOFF,'escaloes':{}}
falhas=[]
for esc,cfg in ESCALOES.items():
    results=getjson(f"getResultadosCalendario/{cfg['prova']}/{cfg['fase']}"); time.sleep(0.4)
    ranking=getjson(f"getClassificacoes/{cfg['prova']}/{cfg['fase']}"); time.sleep(0.4)
    print(esc,'resultados',len(results),'classificacao',len(ranking), flush=True)
    played=[r for r in results if r.get('JOG_DATA') and r['JOG_DATA']<=CUTOFF
            and str(r.get('JOG_GOLOS_CASA','')).strip()!='' and str(r.get('JOG_GOLOS_FORA','')).strip()!='']
    print(esc,'jogos realizados',len(played), flush=True)
    equipas={}
    def equipa(nome,logo):
        if nome not in equipas: equipas[nome]={'nome':nome,'logoUrl':logo or '','plantelMap':{}}
        if logo and not equipas[nome]['logoUrl']: equipas[nome]['logoUrl']=logo
        return equipas[nome]
    jogos=[]
    for r in sorted(played,key=lambda x:(int(x['PJO_NUM_JORNADA']),x['JOG_DATA'],x['ID_PROVA_JOGO'])):
        casa,fora=r['EQUIPA_CASA'].strip(),r['EQUIPA_FORA'].strip()
        equipa(casa,r.get('URL_EMBLEMA_CASA')); equipa(fora,r.get('URL_EMBLEMA_FORA'))
        gid=r['ID_PROVA_JOGO']
        try:
            comp_ok,panes=parse_boletim(gid,cfg['competicao'])
        except Exception as e:
            comp_ok,panes=False,{'casa':[],'fora':[]}; falhas.append((esc,gid,str(e)))
        if not comp_ok or not panes['casa'] or not panes['fora']:
            falhas.append((esc,gid,f"comp_ok={comp_ok} casa={len(panes['casa'])} fora={len(panes['fora'])}"))
        jogos.append({'id':gid,'jogoNum':r.get('JOG_NUM_JOGO'),'jornada':'J%02d'%int(r['PJO_NUM_JORNADA']),
            'data':r['JOG_DATA'],'hora':r.get('JOG_HORA'),'casa':casa,'fora':fora,
            'golosCasa':int(r['JOG_GOLOS_CASA']),'golosFora':int(r['JOG_GOLOS_FORA']),
            'recinto':r.get('REC_NOME'),'boletim':panes,
            'boletimUrl':f'https://si.fpa.pt/fap_sa/usrpck_print.print_boletim?p_sessao=1&P_ID_PROVA_JOGO={gid}&p_layout=P300632'})
        for side,team in [('casa',casa),('fora',fora)]:
            pm=equipas[team]['plantelMap']
            for p in panes[side]:
                key=p['cipa'] or (team+str(p['numero'])+p['nome'])
                if key not in pm:
                    pm[key]={'numero':p['numero'],'cipa':p['cipa'],'nome':p['nome'],'nomeCurto':p['nomeCurto'],'golosFAP':0,'jogosFAP':0}
                pm[key]['numero']=p['numero']; pm[key]['golosFAP']+=p['golos']; pm[key]['jogosFAP']+=1
        print(esc,jogos[-1]['jornada'],casa,r['JOG_GOLOS_CASA'],'-',r['JOG_GOLOS_FORA'],fora,'boletim',len(panes['casa']),len(panes['fora']), flush=True)
        time.sleep(0.35)
    # teams also from ranking (in case a team has no played game)
    for row in ranking: equipa(row['CLU_NOME'].strip(), row.get('URL_EMBLEMA') or '')
    eq_list=[]
    for nome in sorted(equipas):
        e=equipas[nome]
        plantel=sorted(e['plantelMap'].values(),key=lambda p:p['numero'])
        eq_list.append({'nome':nome,'logoUrl':e['logoUrl'],'plantel':plantel})
    classificacao=[{'posicao':int(r['PEQ_CLASS_CLASSIFICACAO']),'equipa':r['CLU_NOME'].strip(),
        'pontos':int(r['PEQ_CLASS_PONTOS']),'jogos':int(r['PEQ_CLASS_NUMERO_JOGOS']),
        'vitorias':int(r['PEQ_CLASS_NUMERO_VITORIAS']),'empates':int(r['PEQ_CLASS_NUMERO_EMPATES']),
        'derrotas':int(r['PEQ_CLASS_NUMERO_DERROTAS']),'golosMarcados':int(r['PEQ_CLASS_GOLOS_MARCADOS']),
        'golosSofridos':int(r['PEQ_CLASS_GOLOS_SOFRIDOS'])} for r in ranking]
    out['escaloes'][esc]={'competicao':cfg['competicao'],'prova':cfg['prova'],'fase':cfg['fase'],'zona':cfg['zona'],
        'equipas':eq_list,'jogos':jogos,'classificacao':classificacao}
    print(esc,'equipas',len(eq_list),'atletas',sum(len(e['plantel']) for e in eq_list), flush=True)

# Validacao fria: soma de golos do boletim vs resultado oficial, por jogo.
divergencias=[]
for esc,data in out['escaloes'].items():
    for j in data['jogos']:
        sc=sum(p['golos'] for p in j['boletim']['casa']); sf=sum(p['golos'] for p in j['boletim']['fora'])
        if sc!=j['golosCasa'] or sf!=j['golosFora']:
            divergencias.append({'escalao':esc,'jornada':j['jornada'],'casa':j['casa'],'fora':j['fora'],
                'oficial':[j['golosCasa'],j['golosFora']],'boletim':[sc,sf]})
out['validacao']={'falhasLeitura':falhas,'divergenciasBoletimResultado':divergencias}
os.makedirs(os.path.dirname(os.path.abspath(OUTPUT_PATH)),exist_ok=True)
with open(OUTPUT_PATH,'w') as f:
    json.dump(out,f,ensure_ascii=False,indent=1)
print('FALHAS',falhas)
print('DIVERGENCIAS',divergencias)
print('saida',OUTPUT_PATH,'tamanho',os.path.getsize(OUTPUT_PATH))
print('NOTA: script nao escreve na Drive. Merge para a base so depois de rever divergencias.')
