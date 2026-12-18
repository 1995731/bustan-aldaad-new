"""Render the six narrated lessons from the project root with Python, Pillow
(RAQM), SciPy, NumPy, FFmpeg and Noto Naskh Arabic Bold installed.
"""
from PIL import Image,ImageDraw,ImageFont
import subprocess as sp,math,numpy as np
from scipy.ndimage import map_coordinates
from functools import lru_cache
from pathlib import Path
data={
'reading':('مِن نِعَم الخالق',[(0,'كيف نربط النّعمة بالدّليل؟','سورة النحل، الآية ١٤'),(.18,'شاطئ غزّة','عاد القارب محمّلًا بالسّمك'),(.41,'النّعمة هي البحر','المنفعة هي الغذاء'),(.58,'ما الدّليل من الآية؟','« لَحْمًا طَرِيًّا »'),(.81,'ابحث في الآية','ما الكلمة التي تدلّ على السّفن؟')]),
'listening':('يجود عليّ بشيء فأبخل به',[(0,'ما الدّليل على الإيثار؟','نرتّب أحداث الحكاية'),(.22,'في البداية','كان أمام الرّجل رغيفان'),(.34,'اقترب كلب جائع','أعطاه الرّغيف الأوّل'),(.51,'ثمّ أعطاه الرّغيف الثّاني','ماذا بقي للرّجل؟'),(.68,'لم يبقَ له طعام','فضّل الكلب على نفسه'),(.88,'هذا هو الإيثار','أعطاه طعامه رغم حاجته إليه')]),
'grammar':('الكلمة وأقسامها',[(0,'تَقْرَأُ لَيْلى في نابُلُسَ','اسم   ،   فعل   ،   حرف'),(.24,'ماذا تفعل ليلى؟','تَقْرَأُ فعل مضارع'),(.51,'لَيْلى       ،       نابُلُس','اسم شخص      ،      اسم مدينة'),(.72,'في حرف جرّ','تربط القراءة بمكانها'),(.9,'تَقْرَأُ لَيْلى في نابُلُسَ','صنّف الكلمات بنفسك')]),
'spelling':('اللّام الشّمسيّة والقمريّة',[(0,'هل نسمع اللّام؟','نكتبها في الحالتين'),(.16,'في أريحا','النَّخْل    ،    الْقَمَر'),(.34,'النَّخْل','لام شمسيّة ونون مشدّدة'),(.62,'الْقَمَر','لام قمريّة ننطقها'),(.84,'الزَّيْتُون','هل نطقتَ اللّام؟')]),
'handwriting':('الجيم والحاء بخطّ النّسخ',[(0,'جَنين     ،     حَيفا','لاحظ أوّل حرف'),(.18,'جـ','رأس الحرف على السّطر'),(.38,'جـ','نقطة أسفل الجيم'),(.49,'حـ','رأس الحرف بلا نقطة'),(.64,'ثَلْج      ،      مِلْح','انظر إلى آخر الكلمة'),(.83,'ج     ح','جرّب في لوحة الخطّ')]),
'expression':('ملء الفراغ بالكلمة المناسبة',[(0,'كيف نختار الكلمة؟','نقرأ الجملة ونفهم معناها'),(.16,'شَرِبَ حتّى  ....','ارْتَوى   أم   عَطِشَ؟'),(.36,'ما نتيجة الشّرب؟','فكّر قبل أن تختار'),(.47,'شَرِبَ حتّى ارْتَوى','أي زال عطشه'),(.66,'رأى الرّجل كلبًا يلهث','عاد إلى البئر لكي ....'),(.89,'أكمل الجملة','ما الذي يحتاج إليه الكلب؟')])}
from scipy.ndimage import gaussian_filter1d
from PIL import ImageOps
import random

# The rig uses the original portrait's coordinates. Visemes are estimated
# from energy and spectral balance, independent of head and shoulder motion.
teacher=Image.open('assets/images/identity/cartoon-teacher.webp').convert('RGBA')
art=np.asarray(teacher)
def patch(box,warp):
 x,y,w,h=box
 yy,xx=np.indices((h,w),dtype=float)
 u,v=warp(xx+x,yy+y)
 a=art[y:y+h,x:x+w]
 return Image.fromarray(np.stack([map_coordinates(ch,[v-y,u-x],order=1,mode='nearest')
             for ch in a.transpose(2,0,1)],axis=2))

def smooth(x):
 x=np.clip(x,0,1)
 return x*x*(3-2*x)

@lru_cache(256)
def lips(opening,rounding):
 def warp(x,y):
  dx=x-289
  v=y-217+.17*dx+.004*dx**2
  edge=smooth((45-abs(dx))/15)*smooth((29-abs(v))/14)
  u=x+dx*(rounding*.15)*edge
  # Upper teeth remain close to the upper lip as the jaw drops.
  dv=np.interp(v,[-29,-8,-2,0,1+opening*1.6,9+opening*1.58,35],[-29,-11,-6,-4,10,18,35])
  return u,y+(dv-v)*smooth((35-abs(dx))/15)*smooth((33-abs(v))/9)
 img=patch((242,195,94,67),warp)
 if opening==0:
  d=ImageDraw.Draw(img)
  d.line([(j+47,round(22-.17*j-.004*j*j)) for j in range(-26,25)],(143,48,42,255),2)
 return img

@lru_cache(360)
def features(blink,look,brow):
 def warp(x,y):
  u=x.copy();v=y.copy()
  for cx,cy,w,h in [(224,160,36,23),(316,141,22,21)]:
   dx=(x-cx)/w;dy=(y-cy+dx*4)/h
   bounds=smooth((1.13-abs(dx))/.28)
   iris=smooth((.98-abs(dx))/.43)*smooth((1.02-abs(dy))/.53)
   u-=look*.029*w*iris
   v-=look*.18*iris
   lift=smooth((1.53-abs(dx))/.55)*smooth((22-abs(y-cy+48+dx*6))/10)
   v+=brow*.85*lift
   if blink:
    b=blink/5
    seam=.53-.36*dx**2
    s=(dy-seam*b)/(1-.977*b)
    closed=np.where(s<-1,-1+(dy+1-b*(1+seam-.023))/(1+b*1.7),
              np.where(s>1,1+(dy-1+b*(1-seam-.023))/(1+b*.44),s))
    v+=(closed-dy)*h*bounds*smooth((1.8-abs(dy))/.54)
  return u,v
 img=patch((174,83,176,112),warp)
 if blink>=4:
  d=ImageDraw.Draw(img)
  for cx,cy,w,h in [(224,160,36,23),(316,141,21,21)]:
   if blink==5 and w==36:
    for row in range(39,88):
     for col in range(86,96):
      img.putpixel((col,row),img.getpixel((96,row)))
   d.line([(cx+j-174,cy-83+(.53-.36*(j/w)**2)*h*blink/5-j/w*4) for j in range(-w,w+1)],(72,24,17,255),3)
 return img

def motion(k,steps,pcm):
 frames=np.pad(pcm,(0,-len(pcm)%720)).reshape(-1,720)
 energy=np.sqrt((frames**2).mean(axis=1))
 loudness=np.clip(energy/np.percentile(energy,94),0,1)
 bands=abs(np.fft.rfft(frames*np.hanning(720)))**2
 ratio=lambda lo,hi: bands[:,lo:hi].sum(axis=1)/(1+bands.sum(axis=1))
 rounded=gaussian_filter1d(ratio(4,23)-ratio(56,130),.85)
 mouth=gaussian_filter1d(loudness**.64*(1-.62*ratio(110,325)),.57)
 rand=random.Random(k)
 T=len(frames)/fps
 cues=[0.0]
 for step in steps[1:]:
  p=round(step[0]*len(frames))
  cues.append((p-7+np.argmin(gaussian_filter1d(loudness,1)[p-7:p+8]))/fps)
 blinks=[t-.09 for t in cues[1:] if rand.random()<.7]
 for a,b in zip(cues,cues[1:]+[T]):
  if b-a>3.3: blinks.append(a+rand.uniform(1.45,b-a-1.1))
 nods=[]
 for a in cues:
  i=int(a*fps)
  nods.append((a+.28+np.argmax(loudness[i+7:i+26])/fps,rand.uniform(.65,1.1)))
  nods.append((a+rand.uniform(2.0,2.9),rand.uniform(.24,.64)))
 for i,e in enumerate(mouth):
  sec=i/fps
  idx=sum(sec>=a for a in cues)-1
  dt=sec-cues[idx]
  gaze=sum(float(smooth((sec-a+.17)/.24)-smooth((sec-a-1.12)/.26)) for a in cues[1:])
  lean=sum(float(smooth((sec-a+.12)/.58)-smooth((sec-a-1.28)/.64)) for a in cues[1:])
  blink=max([0]+[math.exp(-((sec-a)/(.047 if sec<a else .084))**2) for a in blinks])
  nod=sum(weight*(math.exp(-((sec-a)/.153)**2)-.32*math.exp(-((sec-a-.22)/.19)**2)) for a,weight in nods)
  breath=math.sin(1.59*sec+.38*math.sin(sec))
  angle=2.1*math.sin(sec*1.24+.4*math.sin(sec))+.9*math.sin(.73*sec)+3*lean-1.8*nod
  look=round(4*gaze+math.sin(sec*1.97))
  brow=round(3*math.exp(-((dt-.32)/.33)**2)+math.sin(sec*2.4)-nod)
  face=teacher.copy()
  face.paste(features(round(5*blink),look,brow),(174,83))
  face.paste(lips(round(10*e),round(np.clip(rounded[i]*4-1,-1,3)) if e>.12 else 0),(242,195))
  # Rotation around the neck fades out over the folds of the scarf.
  rad=math.radians(angle);cs=math.cos(rad);sn=math.sin(rad)
  def at(x,y):
   f=float(smooth((386-y)/160))
   X=x-218-7*lean;Y=y-306-6*nod-3*lean
   return (x+f*(X*cs-Y*sn+218-x),y+f*(X*sn+Y*cs+306-y))
  mesh=[((0,y,486,y+24),at(0,y)+at(0,y+24)+at(486,y+24)+at(486,y)) for y in range(0,384,24)]
  face.paste(face.transform((486,384),Image.Transform.MESH,mesh,Image.Resampling.BILINEAR),(0,0))
  actor=ImageOps.mirror(face.crop((0,0,486,665)))
  yield i,idx,dt,actor,round(853-4*lean+3*math.sin(sec*.88)),round(69+2.8*breath)
@lru_cache(None)
def font(n):return ImageFont.truetype('/usr/share/fonts/truetype/noto/NotoNaskhArabic-Bold.ttf',n)
def label(d,x,y,s,n,c,limit=765):
 while d.textlength(s,font=font(n))>limit:n-=2
 d.text((x,y),s,font=font(n),fill=c,anchor='mm',direction='rtl')
fps=25
outdir=Path('assets/films')
for k,(title,steps) in data.items():
 src='assets/audio/teacher/film-'+k+'.mp3'
 pcm=np.frombuffer(sp.check_output(['ffmpeg','-loglevel','error','-i',src,'-f','s16le','-ac','1','-ar','18000','-']),dtype='<i2').astype(float)
 base=Image.new('RGB',(1280,720),'#ede3c8');d=ImageDraw.Draw(base)
 for y in range(720):d.line((0,y,1280,y),fill=(244-y//35,240-y//48,214-y//50))
 d.ellipse((840,45,1360,730),'#c3d7b5')
 d.rounded_rectangle((26,38,907,680),35,'#a4743c')
 d.rounded_rectangle((36,48,897,670),30,'#edc08b')
 d.rounded_rectangle((47,59,886,659),24,'#123e36')
 d.rounded_rectangle((245,79,689,137),25,'#21594b')
 label(d,467,110,'بستان الضاد     الصف الخامس',32,'#fff9e6')
 label(d,467,198,title,57,'#ffd48a')
 d.line((121,259,812,259),'#78a791',2)
 d.rounded_rectangle((132,649,217,658),4,'white')
 track=sp.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pixel_format','rgb24','-video_size','1280x720','-framerate',str(fps),'-i','-', '-i',src,'-c:v','libx264','-threads','2','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-c:a','aac','-movflags','+faststart',str(outdir/(k+'.mp4'))],stdin=sp.PIPE)
 @lru_cache(None)
 def board(idx,offset):
  start,line,desc=steps[idx]
  im=base.copy();d=ImageDraw.Draw(im)
  letter=k=='handwriting' and idx in [1,2,3,4,5]
  if letter:d.line((145,391,798,391),'#98c4b4',2)
  label(d,467,363+offset,line,115 if letter else 74,'white')
  if k=='handwriting' and idx==1:d.rectangle((414,396,520,444),'#123e36')
  d.rounded_rectangle((89,455,844,571),23,'#fff5dd')
  label(d,467,517,desc,53,'#164536',720)
  for j in range(len(steps)):
   x=467+int((len(steps)-1-2*j)*21)
   d.ellipse((x-8,603,x+8,619),'#ffd48a' if j==idx else '#588779')
  return im
 for i,idx,dt,actor,xpos,ypos in motion(k,steps,pcm):
  im=board(idx,int(25*max(0,1-dt/.26)**2)).copy()
  im.paste(actor,(xpos,ypos),actor)
  if i==15:im.save(outdir/(k+'.jpg'),quality=88)
  track.stdin.write(im.tobytes())
 track.stdin.close();assert track.wait()==0
 print(k,len(pcm)/18000,flush=True)
