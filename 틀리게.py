import re
def sub(f,a,b):
    s=open(f,encoding="utf8",newline="").read(); assert s.count(a)>=1,(f,a); open(f,"w",encoding="utf8",newline="").write(s.replace(a,b,1))
import os
sub("site/lab/index.html","translateY(-2.3px) rotate(45deg)","translateY(2.3px) rotate(45deg)")
sub("site/lab/sw.js",'c.match("./")).then(m=>m||fetch(r))','c.match("./zz")).then(m=>m||fetch(r))')
for k in ["lab","prod"]:
    f="site/"+k+"/index.html"
    if os.path.exists(f): sub(f,"</style>",".failpop{display:none!important}</style>")
open("site/lab/index.html","a",encoding="utf8").write('<script>addEventListener("load",()=>setTimeout(()=>{document.querySelector("#print").style.width="140px"},200))</script>')
