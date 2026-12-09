"""Run in extracted RC.6.6 setup folder. Downloads pinned official npm artifacts."""
import hashlib, io, json, tarfile, urllib.request, zipfile, pathlib, tempfile, shutil, base64
ROOT=pathlib.Path(__file__).resolve().parent
PACKAGES=[('@ffmpeg/ffmpeg','0.12.15'),('@ffmpeg/core','0.12.10')]
def get(url):
    with urllib.request.urlopen(url,timeout=180) as response: return response.read()
def main():
    if not (ROOT/'index.html').is_file(): raise RuntimeError('Extract the entire setup ZIP first.')
    with tempfile.TemporaryDirectory() as work:
        vendor=pathlib.Path(work)/'vendor'/'ffmpeg'; vendor.mkdir(parents=True)
        for pkg,version in PACKAGES:
            print('Downloading',pkg,version,flush=True)
            info=json.loads(get('https://registry.npmjs.org/'+pkg.replace('/','%2f')+'/'+version))
            if info.get('name')!=pkg or info.get('version')!=version: raise RuntimeError('Unexpected package metadata')
            dist=info['dist']; url=dist['tarball']
            if not url.startswith('https://registry.npmjs.org/'): raise RuntimeError('Unexpected tarball host')
            data=get(url); algorithm,expected=dist['integrity'].split('-',1)
            if algorithm!='sha512' or base64.b64encode(hashlib.sha512(data).digest()).decode()!=expected: raise RuntimeError('Integrity check failed')
            with tarfile.open(fileobj=io.BytesIO(data),mode='r:gz') as archive:
                for m in archive.getmembers():
                    if not m.isfile(): continue
                    if m.name.startswith('package/dist/umd/'):
                        relative=pathlib.PurePosixPath(m.name.removeprefix('package/dist/umd/'))
                        if relative.is_absolute() or '..' in relative.parts: raise RuntimeError('Invalid path')
                        dest=vendor.joinpath(*relative.parts);dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(archive.extractfile(m).read())
                    elif m.name in ('package/LICENSE','package/LICENSE.md','package/LICENSE.txt','package/README.md','package/package.json'):
                        (vendor/(pkg.split('/')[-1]+'-'+pathlib.PurePosixPath(m.name).name)).write_bytes(archive.extractfile(m).read())
        for name in ('ffmpeg.js','814.ffmpeg.js','ffmpeg-core.js','ffmpeg-core.wasm'):
            if not (vendor/name).is_file() or (vendor/name).stat().st_size<100: raise RuntimeError('Missing '+name)
        with (vendor/'ffmpeg-core.wasm').open('rb') as f:
            if f.read(4)!=b'\x00asm': raise RuntimeError('Invalid WASM')
        out=ROOT/'framecraft-v5-rc.6.6-with-vendor.zip'
        with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
            z.write(ROOT/'index.html','index.html')
            for p in vendor.rglob('*'):
                if p.is_file(): z.write(p,p.relative_to(pathlib.Path(work)).as_posix())
        with zipfile.ZipFile(out) as z:
            if z.testzip(): raise RuntimeError('ZIP integrity failed')
        print('Ready:',out)
if __name__=='__main__': main()
