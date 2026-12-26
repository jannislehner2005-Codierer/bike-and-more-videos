# Procedural sound effects (no credits). usage: python3 scripts/sfx.py  -> public/audio/sfx_*.wav
import numpy as np, wave
from scipy.signal import butter, lfilter
SR=48000; rng=np.random.default_rng(7)
def bp(x,lo,hi): b,a=butter(2,[lo/(SR/2),hi/(SR/2)],'band'); return lfilter(b,a,x)
def lp(x,f): b,a=butter(2,f/(SR/2)); return lfilter(b,a,x)
def T(d): return np.arange(int(SR*d))/SR
def save(n,x,pk=.6):
    x=x/np.abs(x).max()*pk; f=min(len(x)//2,240); x[:f//4]*=np.linspace(0,1,f//4); x[-f:]*=np.linspace(1,0,f)
    w=wave.open(f'public/audio/sfx_{n}.wav','wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x*32767).astype('<i2').tobytes()); w.close()
def click(f,d=.05):
    t=T(d); return (np.sin(2*np.pi*f*t)*.6+np.sin(2*np.pi*f*1.62*t)*.3)*np.exp(-t/.009)+rng.normal(size=len(t))*np.exp(-t/.0015)*.4
def seq(times,d,f0,jit=.12):
    x=np.zeros(int(SR*d))
    for s in times:
        c=click(f0*(1+rng.uniform(-jit,jit)))*rng.uniform(.4,1); i=int(s*SR)
        if i<len(x)-len(c): x[i:i+len(c)]+=c
    return x
save('rattle',seq(np.cumsum(rng.uniform(.03,.085,60)),2.8,2500),.5)
save('tick',click(3200,.08),.5)
t=T(.7); e=np.sin(np.pi*(t/.7))**2; save('whoosh',bp(rng.normal(size=len(t)),300,2400)*e,.45)
t=T(.5); th=np.sin(2*np.pi*(55+70*np.exp(-t/.03))*t)*np.exp(-t/.11)+lp(rng.normal(size=len(t)),900)*np.exp(-t/.02)*1.2; save('thud',th,.8)
t=T(.7); cl=sum(np.sin(2*np.pi*f*t)*np.exp(-t/d)*g for f,d,g in((1830,.16,.5),(2970,.1,.4),(4310,.06,.3),(790,.12,.5))); th=np.pad(th,(0,len(t)-len(th))); save('crash',th+cl*.6+bp(rng.normal(size=len(t)),1500,6000)*np.exp(-t/.05)*.5,.8)
t=T(.8); save('ding',(np.sin(2*np.pi*1320*t)+.5*np.sin(2*np.pi*1980*t)+.25*np.sin(2*np.pi*2640*t))*np.exp(-t/.2),.4)
t=T(1.3); save('hiss',bp(rng.normal(size=len(t)),3000,9500)*np.minimum(1,t/.05)*np.exp(-t/.6),.35)
t=T(.35); save('boing',np.sin(2*np.pi*(150+60*np.exp(-t/.05))*t)*np.exp(-t/.08)+lp(rng.normal(size=len(t)),500)*np.exp(-t/.03),.6)
