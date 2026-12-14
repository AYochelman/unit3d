import cv2, json, glob, numpy as np
det=json.load(open('det.json')); fs=sorted(glob.glob('ty/*.jpg')); N=len(fs)
F={0:(190,110,60,85),16:(183,150,55,80),32:(186,150,55,85),48:(184,150,55,85),64:(177,160,50,80),80:(170,160,50,80),96:(160,160,55,80),112:(161,170,55,80),128:(187,164,50,80),144:(188,154,50,80),160:(176,149,52,78),176:(202,164,40,60),192:(207,174,35,55),208:(170,174,38,55),224:(153,172,40,58),240:(169,174,38,55),256:(173,173,38,55),272:(172,173,38,55),288:(176,173,38,55),304:(181,173,38,55),320:(179,180,38,55),336:(180,183,38,55),352:(208,178,40,60),368:(206,158,45,70),379:(206,158,45,70)}
B={0:(55,128,30,35),16:(51,148,35,42),32:(29,145,35,42),48:(31,145,35,42),64:(44,150,35,42),80:(64,150,35,42),96:(76,152,35,42),112:(71,150,35,42),128:(73,152,35,42),144:(76,152,35,42),160:(92,156,33,40),176:(104,156,35,42),192:(105,162,32,38),208:(98,162,32,38),224:(93,162,32,38),240:(96,165,32,38),256:(102,168,32,38),272:(101,168,32,38),288:(101,168,32,38),304:(104,168,32,38),320:(100,168,32,38),336:(101,168,32,38),352:(101,171,34,40),368:(44,158,40,45),379:(44,158,40,45)}
def interp(K,i):
    ks=sorted(K); 
    for a,b in zip(ks,ks[1:]):
        if a<=i<=b:
            t=(i-a)/(b-a); return [2*(K[a][j]*(1-t)+K[b][j]*t) for j in range(4)]
PAD=1.5
for i,f in enumerate(fs):
    im=cv2.imread(f); h,w=im.shape[:2]
    mask=np.zeros((h,w),np.uint8)
    for K in (F,B):
        cx,cy,rx,ry=interp(K,i)
        cv2.ellipse(mask,(int(cx),int(cy)),(int(rx*PAD),int(ry*PAD)),0,0,360,255,-1)
    for j in range(max(0,i-4),min(N,i+5)):
        for (x,y,bw,bh) in det[str(j)]:
            if y+bh/2<0.45*h and bw>=50:
                cv2.ellipse(mask,(x+bw//2,y+bh//2),(int(bw*0.75),int(bh*0.9)),0,0,360,255,-1)
    small=cv2.resize(im,(w//30,h//30),interpolation=cv2.INTER_AREA)
    pix=cv2.resize(small,(w,h),interpolation=cv2.INTER_NEAREST)
    pix=cv2.GaussianBlur(pix,(0,0),6)
    m=cv2.GaussianBlur(mask,(0,0),5).astype(np.float32)[...,None]/255
    m=np.clip(m*1.6,0,1)
    out=(im*(1-m)+pix*m).astype(np.uint8)
    cv2.imwrite('tyb/%04d.jpg'%(i+1),out,[cv2.IMWRITE_JPEG_QUALITY,95])
tiles=[cv2.resize(cv2.imread('tyb/%04d.jpg'%(i+1)),(174,312)) for i in range(0,380,8)]
tiles+= [np.zeros_like(tiles[0])]*(48-len(tiles))
cv2.imwrite('dbg2.jpg',np.vstack([np.hstack(tiles[r:r+12]) for r in range(0,48,12)]))
