import cv2, glob, json, sys
d=sys.argv[1]
ff=cv2.CascadeClassifier(cv2.data.haarcascades+'haarcascade_frontalface_default.xml')
fa=cv2.CascadeClassifier(cv2.data.haarcascades+'haarcascade_frontalface_alt2.xml')
pf=cv2.CascadeClassifier(cv2.data.haarcascades+'haarcascade_profileface.xml')
out={}
for i,f in enumerate(sorted(glob.glob(d+'/*.jpg'))):
    im=cv2.imread(f); g=cv2.equalizeHist(cv2.cvtColor(im,cv2.COLOR_BGR2GRAY))
    boxes=[]
    for c,mn in ((ff,6),(fa,4),(pf,5)):
        for (x,y,w,h) in c.detectMultiScale(g,1.08,mn,minSize=(45,45)):
            boxes.append([int(x),int(y),int(w),int(h)])
    out[i]=boxes
json.dump(out,open(d+'/../det.json','w'))
import collections
print(collections.Counter(len(v) for v in out.values()))
