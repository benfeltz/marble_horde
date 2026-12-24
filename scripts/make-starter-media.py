"""Seamless stone floor and two sounds, made from code. Needs numpy, Pillow and ffmpeg."""
import numpy as np, subprocess, wave
from PIL import Image, ImageFilter
r=np.random.default_rng(7);N=512
def noise(k):  # tiling value noise
    g=r.random((k,k));g=np.pad(g,((0,1),(0,1)),mode='wrap');t=np.linspace(0,k,N,endpoint=False);i=t.astype(int);f=t-i;f=f*f*(3-2*f)
    a=g[i][:,i];b=g[i][:,i+1];c=g[i+1][:,i];d=g[i+1][:,i+1];fx=f[None,:];fy=f[:,None];return (a*(1-fx)+b*fx)*(1-fy)+(c*(1-fx)+d*fx)*fy
h=.5*noise(6)+.3*noise(17)+.2*noise(60);img=.9+.11*(h-.5);S=N//2;y,x=np.mgrid[0:N,0:N];wob=(noise(9)-.5)*7
for j in range(2):
    for i in range(2):
        m=(x//S==i)&(y//S==j);img[m]*=.96+.07*r.random()
u=np.minimum((x+wob)%S,S-(x+wob)%S);v=np.minimum((y+wob.T)%S,S-(y+wob.T)%S);e=np.minimum(u,v)
img*=.62+.38*np.clip((e-1.5)/5,0,1);img+=.05*np.exp(-((e-9)/3)**2)
for n,t in ((5,.012),(8,.009)):
    c=np.abs(noise(n)-.5);img*=1-.2*np.clip(1-c/t,0,1)*(noise(4)>.55)
a=(np.clip(img,0,1)*255).astype('uint8');Image.fromarray(np.dstack([a,a,np.clip(a.astype(int)+2,0,255).astype('uint8')])).filter(ImageFilter.GaussianBlur(.4)).save('assets/textures/flagstone.webp',quality=82,method=6)
R=44100
def save(n,s):
    s=np.clip(s/np.abs(s).max()*.85,-1,1);p='/tmp/%s.wav'%n
    with wave.open(p,'wb') as w:w.setnchannels(1);w.setsampwidth(2);w.setframerate(R);w.writeframes((s*32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',p,'-c:a','aac','-b:a','96k','-movflags','+faststart',f'assets/sounds/{n}.m4a'],check=True)
t=np.arange(int(R*.9))/R;lp=np.convolve(r.standard_normal(len(t)),np.ones(60)/60,'same')
save('slam',np.sin(2*np.pi*(38*t+18*(1-np.exp(-t*14))))*np.exp(-t*5)+lp*4*np.exp(-t*9))
t=np.arange(int(R*1.3))/R;s=np.zeros(len(t))
s+=np.sin(2*np.pi*(150*t+40*t*t))*(np.sin(2*np.pi*23*t)>0)*np.exp(-t*7)*.25
for i,f in enumerate([523,659,784,1047,1319]):
    q=np.clip(t-.16-i*.085,0,None);s+=np.sin(2*np.pi*f*q)*np.exp(-q*5)*(q>0)*.4+np.sin(2*np.pi*f*2.76*q)*np.exp(-q*11)*(q>0)*.12
save('chest',s)
