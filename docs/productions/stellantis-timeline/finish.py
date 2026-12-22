import cv2,numpy as np,cairocffi as cairo,sys
W,H=1080,1920
def finish(src,cap,num,out):
    im=cv2.imread(src)
    # bloom at quarter size, from the bright parts only
    s=cv2.resize(im,(W//4,H//4),interpolation=cv2.INTER_AREA); g=cv2.max(s,cv2.cvtColor(cv2.cvtColor(s,cv2.COLOR_BGR2GRAY),cv2.COLOR_GRAY2BGR))
    hi=cv2.subtract(s,(178,178,178,0)); b=cv2.addWeighted(cv2.GaussianBlur(hi,(0,0),5),.7,cv2.GaussianBlur(hi,(0,0),26),.75,0)
    im=cv2.add(im,cv2.resize(b,(W,H),interpolation=cv2.INTER_CUBIC))
    # haze gathering at the far end
    m=np.zeros((H//8,W//8),np.uint8); cv2.ellipse(m,(int(W*.62/8),int(H*.315/8)),(46,20),0,0,360,255,-1); m=cv2.GaussianBlur(m,(0,0),14)
    m=cv2.resize(m,(W,H),interpolation=cv2.INTER_CUBIC); hz=cv2.merge([cv2.convertScaleAbs(m,alpha=.17),cv2.convertScaleAbs(m,alpha=.125),cv2.convertScaleAbs(m,alpha=.09)]); im=cv2.add(im,hz)
    # shade for the words
    sh=np.ones((H,1,1),np.float32); y=np.arange(H)/H; sh[:,0,0]=np.clip(.12+np.clip((y-.145)/.09,0,1),0,1); v=np.clip(1-(np.clip(y-.8,0,1)/.2)**2*.35,0,1); sh[:,0,0]*=v
    im=(im*sh).astype(np.uint8)
    n=np.random.default_rng(3).normal(0,2.2,(H,W,1)); im=np.clip(im+n,0,255).astype(np.uint8)
    a=cv2.cvtColor(im,cv2.COLOR_BGR2BGRA).copy(); sf=cairo.ImageSurface.create_for_data(memoryview(a.reshape(-1)),cairo.FORMAT_RGB24,W,H); c=cairo.Context(sf)
    def t(x,y,s,sz,col,face='Geist',w=cairo.FONT_WEIGHT_BOLD):
        c.select_font_face(face,cairo.FONT_SLANT_NORMAL,w); c.set_font_size(sz); c.set_source_rgba(*col); c.move_to(x,y); c.show_text(s); return c.text_extents(s)[4]
    yy=150
    c.select_font_face('Geist SemiBold',cairo.FONT_SLANT_NORMAL,0); c.set_font_size(54); L=['']
    for w_ in ' '.join(cap).split():
        q=(L[-1]+' '+w_).strip()
        if c.text_extents(q)[4]>930: L.append(w_)
        else: L[-1]=q
    cap=L
    for l in cap: t(72,yy,l,54,(1,1,1,1),'Geist SemiBold',0); yy+=70
    if num:
        yy+=12; k=t(72,yy+10,num[0],78,(.52,.72,1,1)); t(72+k+18,yy+10,num[1],40,(.70,.80,.95,1),'Geist Medium',0)
    sf.flush(); cv2.imwrite(out,a[:,:,:3])
F={'cars':(['In July 2023 a condition was added:','if Brampton closes before 2036,','Stellantis is in default, with some exceptions.'],None),
'last':(['In December 2023, the Brampton plant','built its last car.'],None),
'stop':(['By March 2025 Ottawa had paid $222 million','for the Windsor and Brampton plants.'],('20','months without a car')),
'clip':(['"$831 million is on the table," the industry minister tells the House on December 8.'],('36','months without a car')),
'gap':(['More than 2,200 Brampton workers','are still laid off.'],('31','months without a car')),
'future':(['For the first 18 months of the new deal,',"the plant doesn't have to make anything."],('36','months without a car'))}
for k in sys.argv[1:]: finish(f'/tmp/line/out/{k}_hd.png',*F[k],f'/tmp/line/out/{k}_final.png')
