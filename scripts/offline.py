from pathlib import Path
import json,hashlib
files=sorted({p for pattern in ['manifest.webmanifest','*.html','*.mp3','1796901123015.jpg','1797060519359.jpg','مضغوط*.pdf','assets/**/*','css/*.css','content/*.js','content/*.json','content/listening.txt','js/*.js'] for p in Path('.').glob(pattern) if p.is_file() and p.name!='diagnostic.js'})
hashes={str(f):hashlib.sha256(f.read_bytes()).hexdigest() for f in files}
digest=hashlib.sha256()
for f in files:
 digest.update(str(f).encode())
 digest.update(f.read_bytes())
Path('offline-list.js').write_text('const version="'+digest.hexdigest()[:16]+'", files='+json.dumps(list(map(str,files)),ensure_ascii=False,indent=2)+';\nconst hashes='+json.dumps(hashes,ensure_ascii=False)+';\n')
print(len(files),sum(f.stat().st_size for f in files))
