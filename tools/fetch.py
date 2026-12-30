"""Download the CC0 Poly Haven sources into raw/ and verify each checksum."""
import json,os,hashlib,urllib.request as u,concurrent.futures as c
H={"User-Agent":"asset-fetch"}
g=lambda x:u.urlopen(u.Request(x,headers=H),timeout=90).read()
T="cliff_side rock_face_03 rock_face_04 sandstone_cracks snow_02 snow_field_aerial brown_leather denim_fabric_03".split()
SKY="table_mountain_2_puresky"
J=[]
for n in T:
    f=json.loads(g("https://api.polyhaven.com/files/"+n))
    J+=[(f"raw/{n}_{s}.jpg",f[m]["1k"]["jpg"]) for m,s in (("Diffuse","c"),("nor_gl","n"),("arm","m"))]
J.append(("raw/sky.hdr",json.loads(g("https://api.polyhaven.com/files/"+SKY))["hdri"]["8k"]["hdr"]))
def get(a):
    p,i=a;assert i["url"].startswith("https://dl.polyhaven.org/")
    if os.path.exists(p) and hashlib.md5(open(p,"rb").read()).hexdigest()==i["md5"]: return 0
    d=g(i["url"]);assert hashlib.md5(d).hexdigest()==i["md5"],p
    open(p,"wb").write(d);return len(d)
with c.ThreadPoolExecutor(8) as x: print("files",len(J),"MB",round(sum(x.map(get,J))/1e6,1))
