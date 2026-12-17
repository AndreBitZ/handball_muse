#!/usr/bin/env python3
"""Pipeline externa fase 5: tracking anonimo por cor, pos-jogo.
Stack leve: Python + numpy + scipy + Pillow + ffmpeg no PATH. Sem OpenCV.
Video nunca e enviado para Drive; entrada e MP4 local (ou ficheiro que o
utilizador descarregou do YouTube). Saida: handball_muse_tracking v1.
Qualidade em jogo real NAO e afirmada: so o POC contra marcacao manual decide.
"""
import argparse, csv, json, math, subprocess, sys
from datetime import datetime, timezone
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage
from scipy.optimize import linear_sum_assignment

TEAMS=["MinhaEquipa","Adversário"]
POC=dict(minSampleFrames=300,minCoverage=.9,minDetectionRate=.9,maxMedianErrorM=.5,maxP90ErrorM=1.0,minIdentityRate=.95,maxIdentitySwapsPer10Min=1)

def homography(src,dst):
    src=np.asarray(src,float); dst=np.asarray(dst,float)
    if len(src)<4 or len(src)!=len(dst): raise ValueError("calibracao precisa de 4+ pares de pontos")
    A=[]
    for (x,y),(u,v) in zip(src,dst):
        A += [[-x,-y,-1,0,0,0,u*x,u*y,u],[0,0,0,-x,-y,-1,v*x,v*y,v]]
    _,_,vt=np.linalg.svd(np.asarray(A)); H=vt[-1].reshape(3,3)
    return H/H[2,2]
def apply_h(H,pts):
    pts=np.asarray(pts,float); q=np.c_[pts,np.ones(len(pts))]@H.T
    return q[:,:2]/q[:,2:3]
def reprojection(H,src,dst):
    e=np.linalg.norm(apply_h(H,src)-np.asarray(dst,float),axis=1)
    return float(np.median(e)),float(np.percentile(e,90))

def probe(path):
    out=subprocess.check_output(["ffprobe","-v","error","-select_streams","v:0","-show_entries","stream=width,height,r_frame_rate,duration","-of","json",str(path)],text=True)
    s=json.loads(out)["streams"][0]; num,den=map(float,s["r_frame_rate"].split("/"))
    return int(s["width"]),int(s["height"]),num/den,float(s.get("duration") or 0)
def frames(path,fps,start=0,duration=None):
    w,h,_,_=probe(path)
    cmd=["ffmpeg","-v","error","-ss",str(start),"-i",str(path)]
    if duration: cmd+=["-t",str(duration)]
    cmd+=["-vf",f"fps={fps}","-f","rawvideo","-pix_fmt","rgb24","-"]
    p=subprocess.Popen(cmd,stdout=subprocess.PIPE); size=w*h*3; i=0
    while True:
        raw=p.stdout.read(size)
        if len(raw)<size: break
        yield start+i/fps,np.frombuffer(raw,np.uint8).reshape(h,w,3).copy(); i+=1
    if p.wait(): raise RuntimeError("ffmpeg falhou a ler o video")
def extract_frame(video,at,out):
    subprocess.check_call(["ffmpeg","-v","error","-ss",str(at),"-i",str(video),"-frames:v","1","-y",str(out)])

def detect(frame,team_cfg,H,min_area,max_area):
    img=frame.astype(float); out=[]
    for team in TEAMS:
        cfg=team_cfg[team]; color=np.asarray(cfg["rgb"],float); tol=float(cfg.get("tolerance",70))
        dist=np.linalg.norm(img-color,axis=2); mask=dist<tol
        mask=ndimage.binary_opening(mask,np.ones((3,3)))
        lab,n=ndimage.label(mask)
        for sl in ndimage.find_objects(lab):
            area=int(mask[sl].sum())
            if not min_area<=area<=max_area: continue
            ys,xs=np.nonzero(mask[sl]); cx=xs.mean()+sl[1].start; cy=ys.mean()+sl[0].start
            # pes aproximados: ponto mais baixo da mancha, melhor que centroide
            foot_y=ys.max()+sl[0].start; foot_x=xs[ys>=ys.max()-2].mean()+sl[1].start
            xy=apply_h(H,[[foot_x,foot_y]])[0]
            if not(0<=xy[0]<=40 and 0<=xy[1]<=20): continue
            mean_dist=float(dist[sl][mask[sl]].mean())
            conf=max(.05,min(.98,1-mean_dist/(tol*1.4)))
            out.append(dict(team=team,x=float(xy[0]),y=float(xy[1]),confidence=round(conf,3),_area=area))
    return out

class Tracker:
    def __init__(self,max_dist=3.0):
        self.prev={t:[] for t in TEAMS}; self.next={t:1 for t in TEAMS}; self.max=max_dist
    def update(self,dets):
        result=[]
        for team in TEAMS:
            cur=[d for d in dets if d["team"]==team]; prev=self.prev[team]
            assigned={}
            if prev and cur:
                cost=np.array([[math.hypot(a["x"]-b["x"],a["y"]-b["y"]) for b in cur] for a in prev])
                r,c=linear_sum_assignment(cost)
                for i,j in zip(r,c):
                    if cost[i,j]<=self.max: assigned[j]=prev[i]["trackId"]
            newprev=[]
            for j,d in enumerate(cur):
                tid=assigned.get(j)
                if not tid: tid=f"{team[:3]}-{self.next[team]}"; self.next[team]+=1
                d=dict(d); d["trackId"]=tid; d.pop("_area",None); result.append(d); newprev.append(d)
            self.prev[team]=newprev
        return result

def run(video,cfg):
    cal=cfg["calibration"]; H=homography(cal["imagePoints"],cal["courtPoints"])
    med,p90=reprojection(H,cal["imagePoints"],cal["courtPoints"])
    fps=float(cfg.get("sampleFps",2)); tracker=Tracker(float(cfg.get("maxTrackJumpM",3)))
    out_frames=[]; expected=int(cfg.get("expectedPlayersPerTeam",7)); detected=0; slots=0
    for t,frame in frames(video,fps,float(cfg.get("videoStartSeconds",0)),cfg.get("durationSeconds")):
        players=tracker.update(detect(frame,cfg["teams"],H,int(cfg.get("minAreaPx",80)),int(cfg.get("maxAreaPx",20000))))
        game_t=float(cfg.get("gameClockAtVideoStart",0))+(t-float(cfg.get("videoStartSeconds",0)))
        parte=2 if game_t>=1800 else 1
        if players: out_frames.append({"t":round(game_t,3),"parte":parte,"players":players})
        detected+=len(players); slots+=expected*2
    duration=(out_frames[-1]["t"]-out_frames[0]["t"]) if len(out_frames)>1 else 0
    game_duration=float(cfg.get("gameDurationSeconds",3600))
    return {"schema":"handball_muse_tracking","schemaVersion":1,"gameId":cfg.get("gameId"),
      "source":"pipeline externa fase5 cor anonima","createdAt":datetime.now(timezone.utc).isoformat(),
      "coordinateSystem":{"x":"0-40m comprimento","y":"0-20m largura","origin":cal.get("origin","canto declarado na calibracao")},
      "clock":{"offsetSeconds":0},"quality":{"detectionRate":round(detected/slots,4) if slots else None,
      "positionErrorM":None,"identityRate":None,"coverage":round(min(1,duration/game_duration),4),
      "calibrationMedianErrorM":round(med,4),"calibrationP90ErrorM":round(p90,4),
      "note":"deteccao/cobertura medidas na pipeline; erro de posicao so POC manual"},
      "frames":out_frames}

def evaluate_poc(m):
    checks=[("amostra",m.get("sampleFrames",0)>=300),("cobertura",m.get("coverage",0)>=.9),
      ("deteccao",m.get("detectionRate",0)>=.9),("erro mediano",m.get("medianErrorM") is not None and m["medianErrorM"]<=.5),
      ("erro p90",m.get("p90ErrorM") is not None and m["p90ErrorM"]<=1)]
    if m.get("namedIdentity"):
        checks += [("identidade",m.get("identityRate",0)>=.95),("trocas identidade",m.get("identitySwapsPer10Min") is not None and m["identitySwapsPer10Min"]<=1)]
    failed=[n for n,ok in checks if not ok]
    return {"pass":not failed,"failed":failed,"criteria":POC,"metrics":m,
      "decision":"tracking anonimo por equipa pode entrar" if not failed and not m.get("namedIdentity") else
                 "tracking com identidade pode entrar" if not failed else "tracking automatico nao entra"}

def evaluate_manual(tracking,manual_csv,game_duration=3600):
    manual={}
    with open(manual_csv,newline="",encoding="utf-8") as f:
        for r in csv.DictReader(f): manual.setdefault(float(r["t"]),[]).append(r)
    by_t={round(f["t"],3):f for f in tracking["frames"]}; errors=[]; detected=0; total=0
    for t,rows in manual.items():
        # frame tracking mais proximo ate 0.6s
        cand=min(by_t.values(),key=lambda f:abs(f["t"]-t),default=None)
        if not cand or abs(cand["t"]-t)>.6: total+=len(rows); continue
        for team in TEAMS:
            truth=[r for r in rows if r["team"]==team]; pred=[p for p in cand["players"] if p["team"]==team]
            total+=len(truth)
            if truth and pred:
                cost=np.array([[math.hypot(float(a["x"])-b["x"],float(a["y"])-b["y"]) for b in pred] for a in truth])
                r,c=linear_sum_assignment(cost)
                for i,j in zip(r,c):
                    if cost[i,j]<=2: errors.append(float(cost[i,j])); detected+=1
    frames=tracking["frames"]; coverage=min(1,(frames[-1]["t"]-frames[0]["t"])/game_duration) if len(frames)>1 else 0
    m={"sampleFrames":len(manual),"coverage":round(coverage,4),"detectionRate":round(detected/total,4) if total else 0,
       "medianErrorM":round(float(np.median(errors)),4) if errors else None,
       "p90ErrorM":round(float(np.percentile(errors,90)),4) if errors else None,"namedIdentity":False}
    return evaluate_poc(m)

def main():
    ap=argparse.ArgumentParser(); sub=ap.add_subparsers(dest="cmd",required=True)
    a=sub.add_parser("frame"); a.add_argument("video"); a.add_argument("--at",type=float,default=0); a.add_argument("--out",default="frame_calibracao.png")
    a=sub.add_parser("run"); a.add_argument("video"); a.add_argument("--config",required=True); a.add_argument("--out",default="tracking.json")
    a=sub.add_parser("poc-template"); a.add_argument("--out",default="marcacao_manual.csv"); a.add_argument("--frames",type=int,default=300); a.add_argument("--step",type=float,default=10)
    a=sub.add_parser("poc"); a.add_argument("tracking"); a.add_argument("manual"); a.add_argument("--game-duration",type=float,default=3600)
    x=ap.parse_args()
    if x.cmd=="frame": extract_frame(x.video,x.at,x.out); print(x.out)
    elif x.cmd=="run":
        cfg=json.loads(Path(x.config).read_text(encoding="utf-8")); data=run(x.video,cfg)
        Path(x.out).write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding="utf-8")
        print(json.dumps({"out":x.out,"frames":len(data["frames"]),"quality":data["quality"]},ensure_ascii=False))
    elif x.cmd=="poc-template":
        with open(x.out,"w",newline="",encoding="utf-8") as f:
            w=csv.writer(f); w.writerow(["t","team","x","y","numero_opcional"])
            for i in range(x.frames):
                for team in TEAMS:
                    for _ in range(7): w.writerow([round(i*x.step,3),team,"","",""])
        print(x.out)
    elif x.cmd=="poc":
        data=json.loads(Path(x.tracking).read_text(encoding="utf-8"))
        print(json.dumps(evaluate_manual(data,x.manual,x.game_duration),ensure_ascii=False,indent=2))
if __name__=="__main__": main()
