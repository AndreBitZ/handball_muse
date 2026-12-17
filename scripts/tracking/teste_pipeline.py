#!/usr/bin/env python3
import json,subprocess,sys,tempfile
from pathlib import Path
root=Path(__file__).parent
with tempfile.TemporaryDirectory() as d:
    subprocess.check_call([sys.executable,str(root/'gerar_sintetico.py'),'s.mp4','v.csv','c.json'],cwd=d)
    subprocess.check_call([sys.executable,str(root/'pipeline.py'),'run','s.mp4','--config','c.json','--out','t.json'],cwd=d)
    out=subprocess.check_output([sys.executable,str(root/'pipeline.py'),'poc','t.json','v.csv','--game-duration','12'],cwd=d,text=True)
    data=json.loads(Path(d,'t.json').read_text()); poc=json.loads(out)
    assert data['schema']=='handball_muse_tracking' and len(data['frames'])==24
    assert all(len(f['players'])==14 for f in data['frames'])
    assert poc['metrics']['detectionRate']==1 and poc['metrics']['medianErrorM']<=.5
    assert poc['failed']==['amostra']  # sintetico curto nao finge POC real
    print('teste pipeline sintetico: OK',poc['metrics'])
