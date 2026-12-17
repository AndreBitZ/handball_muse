#!/usr/bin/env python3
"""Gera MP4 sintetico perspectiva fixa + verdade terreno. Prova software, nao jogo real."""
import csv,json,math,subprocess,sys
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
W,H,FPS,SECONDS=1280,720,10,12
# campo imagem: trapezoido; homografia inversa aproximada por interpolacao bilinear para desenhar
corners=np.array([[100,650],[1180,650],[1050,120],[230,120]],float) # (0,0)(40,0)(40,20)(0,20)
import sys as _s; _s.path.insert(0,str(Path(__file__).parent))
from pipeline import homography,apply_h
_H=homography([[0,0],[40,0],[40,20],[0,20]],corners)
def court_to_image(x,y): return apply_h(_H,[[x,y]])[0]
def main(out="sintetico.mp4",truth="sintetico_verdade.csv",cfg="sintetico_config.json"):
    players=[]
    for i in range(7):
        players.append(("MinhaEquipa",5+i*3,3+i*2,.25+.03*i,.12))
        players.append(("Adversário",35-i*3,17-i*2,-.22-.02*i,-.10))
    rows=[]; proc=subprocess.Popen(["ffmpeg","-v","error","-y","-f","rawvideo","-pix_fmt","rgb24","-s",f"{W}x{H}","-r",str(FPS),"-i","-","-c:v","libx264","-pix_fmt","yuv420p",out],stdin=subprocess.PIPE)
    for fi in range(FPS*SECONDS):
        t=fi/FPS; im=Image.new("RGB",(W,H),(35,120,70)); d=ImageDraw.Draw(im)
        d.polygon([tuple(p) for p in corners],fill=(55,150,90),outline=(255,255,255),width=4)
        for x in range(0,41,10): d.line([tuple(court_to_image(x,0)),tuple(court_to_image(x,20))],fill=(240,240,240),width=2)
        for team,x0,y0,vx,vy in players:
            x=x0+vx*t+math.sin(t+i if False else t)*0; y=y0+vy*t
            px,py=court_to_image(x,y); r=13-5*(y/20); color=(220,30,30) if team=="MinhaEquipa" else (30,80,220)
            d.ellipse([px-r,py-2*r,px+r,py],fill=color)
            if fi%5==0: rows.append([round(t,3),team,round(x,3),round(y,3),""])
        proc.stdin.write(np.asarray(im).tobytes())
    proc.stdin.close(); proc.wait()
    with open(truth,"w",newline="",encoding="utf-8") as f:
        w=csv.writer(f); w.writerow(["t","team","x","y","numero_opcional"]); w.writerows(rows)
    config={"gameId":"sintetico-teste","sampleFps":2,"gameDurationSeconds":12,"expectedPlayersPerTeam":7,"minAreaPx":80,"maxAreaPx":20000,
      "calibration":{"origin":"canto inferior esquerdo sintetico","imagePoints":corners.tolist()+[court_to_image(20,0).tolist(),court_to_image(20,20).tolist()],
      "courtPoints":[[0,0],[40,0],[40,20],[0,20],[20,0],[20,20]]},
      "teams":{"MinhaEquipa":{"rgb":[220,30,30],"tolerance":100},"Adversário":{"rgb":[30,80,220],"tolerance":100}}}
    Path(cfg).write_text(json.dumps(config,ensure_ascii=False,indent=2),encoding="utf-8")
    print(out,truth,cfg)
if __name__=="__main__": main(*sys.argv[1:4])
