#!/usr/bin/env python3
"""Pipeline externa fase 5: tracking anonimo por cor, pos-jogo.
Stack leve: Python + numpy + scipy + Pillow + ffmpeg no PATH. Sem OpenCV.
Video nunca e enviado para Drive; entrada e MP4 local (ou ficheiro que o
utilizador descarregou do YouTube). Saida: handball_muse_tracking v2, zona visivel apenas (camara segue a bola, pan/zoom).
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
POC=dict(minSampleFrames=300,minTemporalCoverage=.8,minVisibleDetectionRate=.9,minCalibratedFrameRate=.9,maxMedianErrorM=.5,maxP90ErrorM=1.0,maxVisibleAreaErrorM=1.0,minIdentityRate=.95,maxIdentitySwapsPer10Min=1)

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


def point_in_polygon(x,y,poly):
    inside=False
    for i in range(len(poly)):
        xi,yi=poly[i]; xj,yj=poly[i-1]
        if ((yi>y)!=(yj>y)) and x < (xj-xi)*(y-yi)/(yj-yi)+xi: inside=not inside
    return inside
def polygon_area(poly):
    return abs(sum((poly[i-1][0]+poly[i][0])*(poly[i-1][1]-poly[i][1]) for i in range(len(poly)))/2)
def clip_court(poly):
    return [[max(0,min(40,float(x))),max(0,min(20,float(y)))] for x,y in poly]
def calibration_at(cfg,video_t,width,height):
    """Keyframe unico legado ou keyframes[] com t (segundos de video).
    Interpola homografias normalizadas entre keyframes; fora do intervalo
    usa o extremo mais proximo e assinala extrapolacao temporal da calibracao,
    nunca extrapola posicoes para fora da zona visivel."""
    cal=cfg.get("calibration") or {}
    keys=cal.get("keyframes") or cfg.get("calibrationKeyframes")
    if not keys:
        H=homography(cal["imagePoints"],cal["courtPoints"]); med,p90=reprojection(H,cal["imagePoints"],cal["courtPoints"])
        poly=cal.get("visibleCourtPolygon") or clip_court(apply_h(H,[[0,0],[width,0],[width,height],[0,height]]).tolist())
        return H,poly,med,p90,"keyframe-unico",1.0
    keys=sorted(keys,key=lambda k:float(k.get("t",k.get("videoT",0))))
    def build(k):
        H=homography(k["imagePoints"],k["courtPoints"]); med,p90=reprojection(H,k["imagePoints"],k["courtPoints"])
        poly=k.get("visibleCourtPolygon") or clip_court(apply_h(H,[[0,0],[width,0],[width,height],[0,height]]).tolist())
        return H,poly,med,p90
    times=[float(k.get("t",k.get("videoT",0))) for k in keys]
    if video_t<=times[0]:
        H,poly,med,p90=build(keys[0]); return H,poly,med,p90,"keyframe-inicial",.9 if video_t<times[0] else 1.0
    if video_t>=times[-1]:
        H,poly,med,p90=build(keys[-1]); return H,poly,med,p90,"keyframe-final",.9 if video_t>times[-1] else 1.0
    for i in range(len(keys)-1):
        if times[i]<=video_t<=times[i+1]:
            a=(video_t-times[i])/max(1e-9,times[i+1]-times[i])
            H1,poly1,med1,p901=build(keys[i]); H2,poly2,med2,p902=build(keys[i+1])
            H=(1-a)*H1+a*H2; H=H/H[2,2]
            poly=clip_court(apply_h(H,[[0,0],[width,0],[width,height],[0,height]]).tolist())
            return H,poly,(1-a)*med1+a*med2,(1-a)*p901+a*p902,f"homografia-interpolada-{i}-{i+1}",max(.5,1-abs(a-.5)*.2)
    raise RuntimeError("calibracao sem intervalo")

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

def detect(frame,team_cfg,H,min_area,max_area,visible_poly=None):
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
            if visible_poly and not point_in_polygon(float(xy[0]),float(xy[1]),visible_poly): continue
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
    width,height,_,_=probe(video)
    fps=float(cfg.get("sampleFps",2)); tracker=Tracker(float(cfg.get("maxTrackJumpM",3)))
    out_frames=[]; detected=0; visible_slots=0; total_frames=0; calibrated=0; vis_cov=[]
    cal_errors=[]
    for t,frame in frames(video,fps,float(cfg.get("videoStartSeconds",0)),cfg.get("durationSeconds")):
        total_frames+=1
        try: H,poly,med,p90,cal_name,cal_conf=calibration_at(cfg,t,width,height)
        except Exception: continue
        calibrated+=1; cal_errors.append(med)
        players=tracker.update(detect(frame,cfg["teams"],H,int(cfg.get("minAreaPx",80)),int(cfg.get("maxAreaPx",20000)),poly))
        game_t=float(cfg.get("gameClockAtVideoStart",0))+(t-float(cfg.get("videoStartSeconds",0)))
        parte=2 if game_t>=1800 else 1
        area=polygon_area(poly); cov=max(0,min(1,area/800)); vis_cov.append(cov)
        xs=[q[0] for q in poly]; ys=[q[1] for q in poly]; cx=sum(xs)/len(xs)
        visible={"polygon":[{"x":round(float(x),3),"y":round(float(y),3)} for x,y in poly],
          "xMin":round(min(xs),3),"xMax":round(max(xs),3),"yMin":round(min(ys),3),"yMax":round(max(ys),3),
          "areaM2":round(area,3),"coverageCourt":round(cov,4),
          "side":"esquerdo" if cx<17 else "direito" if cx>23 else "centro",
          "confidence":round(cal_conf,3),"calibration":cal_name}
        # denominador honesto: esperado apenas proporcional a zona visivel nao e
        # conhecido sem verdade terreno; slots visiveis estimados pela fracao do
        # campo so para diagnostico, POC usa marcacao manual dentro da zona.
        visible_slots += max(1,round(14*cov))
        if players or cfg.get("keepEmptyFrames"):
            out_frames.append({"t":round(game_t,3),"parte":parte,"players":players,
              "visibleArea":visible,"coverage":round(cov,4),"confidence":round(cal_conf,3),
              "calibration":cal_name})
        detected+=len(players)
    duration=(out_frames[-1]["t"]-out_frames[0]["t"]) if len(out_frames)>1 else 0
    game_duration=float(cfg.get("gameDurationSeconds",3600))
    cal=cfg.get("calibration") or {}
    return {"schema":"handball_muse_tracking","schemaVersion":2,"gameId":cfg.get("gameId"),
      "source":"pipeline externa fase5 cor anonima zona visivel","createdAt":datetime.now(timezone.utc).isoformat(),
      "camera":{"mode":"segue-bola-pan-zoom","scope":"zona visivel apenas; fora do enquadramento nao observado"},
      "coordinateSystem":{"x":"0-40m comprimento","y":"0-20m largura","origin":cal.get("origin","canto declarado na calibracao")},
      "clock":{"offsetSeconds":0},"quality":{"detectionRate":None,"visibleDetectionRate":None,
      "positionErrorM":None,"identityRate":None,
      "temporalCoverage":round(min(1,duration/game_duration),4),"coverage":round(min(1,duration/game_duration),4),
      "meanVisibleCourtCoverage":round(sum(vis_cov)/len(vis_cov),4) if vis_cov else None,
      "calibratedFrameRate":round(calibrated/total_frames,4) if total_frames else 0,
      "calibrationMedianErrorM":round(float(np.median(cal_errors)),4) if cal_errors else None,
      "note":"deteccao valida so contra marcacao manual dentro da zona visivel; posicoes fora recusadas"},
      "frames":out_frames}

def evaluate_poc(m):
    temporal=m.get("temporalCoverage",m.get("coverage",0)); detection=m.get("visibleDetectionRate",m.get("detectionRate",0))
    checks=[("amostra zona visivel",m.get("sampleFrames",0)>=300),("cobertura temporal",temporal>=.8),
      ("deteccao zona visivel",detection>=.9),("frames calibrados",m.get("calibratedFrameRate",1)>=.9),
      ("erro mediano",m.get("medianErrorM") is not None and m["medianErrorM"]<=.5),
      ("erro p90",m.get("p90ErrorM") is not None and m["p90ErrorM"]<=1)]
    if m.get("visibleAreaErrorM") is not None: checks.append(("fronteira zona visivel",m["visibleAreaErrorM"]<=1))
    if m.get("namedIdentity"):
        checks += [("identidade",m.get("identityRate",0)>=.95),("trocas identidade",m.get("identitySwapsPer10Min") is not None and m["identitySwapsPer10Min"]<=1)]
    failed=[n for n,ok in checks if not ok]
    return {"pass":not failed,"failed":failed,"criteria":POC,"metrics":m,"scope":"zona visivel; campo inteiro nao exigido",
      "decision":"tracking parcial anonimo por equipa pode entrar" if not failed and not m.get("namedIdentity") else
                 "tracking parcial com identidade pode entrar" if not failed else "tracking automatico nao entra"}

def evaluate_manual(tracking,manual_csv,game_duration=3600):
    manual={}
    with open(manual_csv,newline="",encoding="utf-8") as f:
        for r in csv.DictReader(f): manual.setdefault(float(r["t"]),[]).append(r)
    by_t={round(f["t"],3):f for f in tracking["frames"]}; errors=[]; detected=0; total=0
    for t,rows in manual.items():
        # frame tracking mais proximo ate 0.6s
        cand=min(by_t.values(),key=lambda f:abs(f["t"]-t),default=None)
        if not cand or abs(cand["t"]-t)>.6: total+=len(rows); continue
        poly=[(q["x"],q["y"]) for q in cand.get("visibleArea",{}).get("polygon",[])]
        for team in TEAMS:
            truth=[r for r in rows if r["team"]==team and (not poly or point_in_polygon(float(r["x"]),float(r["y"]),poly))]
            pred=[p for p in cand["players"] if p["team"]==team]
            total+=len(truth)
            if truth and pred:
                cost=np.array([[math.hypot(float(a["x"])-b["x"],float(a["y"])-b["y"]) for b in pred] for a in truth])
                r,c=linear_sum_assignment(cost)
                for i,j in zip(r,c):
                    if cost[i,j]<=2: errors.append(float(cost[i,j])); detected+=1
    frames=tracking["frames"]; coverage=min(1,(frames[-1]["t"]-frames[0]["t"])/game_duration) if len(frames)>1 else 0
    calibrated=sum(1 for f in frames if f.get("visibleArea"))/len(frames) if frames else 0
    m={"sampleFrames":len(manual),"temporalCoverage":round(coverage,4),"coverage":round(coverage,4),
       "visibleDetectionRate":round(detected/total,4) if total else 0,"detectionRate":round(detected/total,4) if total else 0,
       "calibratedFrameRate":round(calibrated,4),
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
            w=csv.writer(f); w.writerow(["t","team","x","y","numero_opcional","dentro_zona_visivel"])
            for i in range(x.frames):
                for team in TEAMS:
                    for _ in range(7): w.writerow([round(i*x.step,3),team,"","",""])
        print(x.out)
    elif x.cmd=="poc":
        data=json.loads(Path(x.tracking).read_text(encoding="utf-8"))
        print(json.dumps(evaluate_manual(data,x.manual,x.game_duration),ensure_ascii=False,indent=2))
if __name__=="__main__": main()
