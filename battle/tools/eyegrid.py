import json
from PIL import Image,ImageDraw,ImageFont
d=json.load(open('/tmp/w/shots.json'));L=[(n,x[1]) for n,l in d for x in l]
json.dump(L,open('/tmp/w/eyelist.json','w'),ensure_ascii=False);F=ImageFont.load_default(15)
H=620
for s in range(0,len(L),8):
    S=Image.new('RGB',(4*520,2*(H+24)),'#222')
    for k,(n,p) in enumerate(L[s:s+8]):
        im=Image.open('/tmp/w/site/'+p).convert('RGB');w=round(im.width*H/im.height);im=im.resize((w,H));D=ImageDraw.Draw(im)
        for i in range(1,20):
            x=w*i/20;y=H*i/20;c='#ff0' if i%2==0 else '#0ff'
            D.line([(x,0),(x,H)],fill=c,width=1) if i%2==0 else D.line([(x,0),(x,8)],fill=c)
            D.line([(0,y),(w,y)],fill=c,width=1) if i%2==0 else D.line([(0,y),(8,y)],fill=c)
            if i%2==0: D.text((x+2,0),str(i*5),fill='#f00',font=F);D.text((0,y),str(i*5),fill='#f00',font=F)
        X=k%4*520;Y=k//4*(H+24);S.paste(im,(X,Y+22));ImageDraw.Draw(S).text((X,Y),f"{s+k} {p.split('/')[-1]}",fill='#fff',font=F)
    S.save(f'/tmp/w/eg{s//8}.jpg',quality=88)
print(len(L))
