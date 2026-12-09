import sys
from PIL import Image
d=sys.argv[1]; fs=[int(x) for x in sys.argv[2].split(',')]; out=sys.argv[3]
crop=tuple(int(x) for x in sys.argv[4].split(',')) if len(sys.argv)>4 else None
ims=[]
for i in fs:
    im=Image.open(f'{d}/{i:05d}.png')
    if crop: im=im.crop(crop)
    ims.append(im)
w,h=ims[0].size; cols=min(5,len(ims)); s=min(1.0, 1100/(w*cols))
rows=(len(ims)+cols-1)//cols
o=Image.new('RGB',(int(w*s)*cols,int(h*s)*rows))
for k,im in enumerate(ims): o.paste(im.resize((int(w*s),int(h*s))),((k%cols)*int(w*s),(k//cols)*int(h*s)))
o.save(out)
