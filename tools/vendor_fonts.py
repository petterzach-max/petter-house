"""Download the two app fonts from the official npm registry, verify sha512, keep only the Latin files."""
import base64, hashlib, io, json, os, sys, tarfile, urllib.request
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'vendor', 'fonts')
PK = {'@fontsource-variable/nunito-sans': 'nunito-sans-latin-wght-normal.woff2', '@fontsource-variable/fraunces': 'fraunces-latin-wght-normal.woff2'}
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'font-vendor/1.0'}), timeout=60).read()
for name, want in PK.items():
    meta = json.loads(get('https://registry.npmjs.org/' + name.replace('/', '%2F') + '/latest'))
    blob = get(meta['dist']['tarball'])
    algo, b64 = meta['dist']['integrity'].split('-', 1)
    if base64.b64encode(hashlib.new(algo, blob).digest()).decode() != b64: sys.exit('hash mismatch ' + name)
    tf = tarfile.open(fileobj=io.BytesIO(blob))
    open(os.path.join(OUT, want), 'wb').write(tf.extractfile('package/files/' + want).read())
    open(os.path.join(OUT, name.split('/')[1] + '-LICENSE.txt'), 'wb').write(tf.extractfile('package/LICENSE').read())
    print(name, meta['version'], algo, 'OK', os.path.getsize(os.path.join(OUT, want)), 'bytes')
