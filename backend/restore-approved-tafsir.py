"""Restore only the pinned tafsir bytes from the exact user-approved 8.6.7 APK.

No publisher version update or content approval is performed.
"""
import hashlib
import json
import pathlib
import re
import sys
import zipfile

APK_SHA256 = '336b587f31b6ea5baecc36feb68dd5eb975c1e452f905cbc5b0c42c6e4728ef2'
TAFSIR_SHA256 = '27630ace6a7bc698972cbff17137913a12affb1962ae53138c8cfd404389fec9'
MAX_HTML = 64 * 1024 * 1024
MARKER = r'<script type="application/json" id="tafsir-review-data">(.*?)</script>'

def sha256_file(path):
    h = hashlib.sha256()
    with pathlib.Path(path).open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()

def recover(apk, destination, apk_digest=APK_SHA256, tafsir_digest=TAFSIR_SHA256):
    if sha256_file(apk) != apk_digest:
        raise ValueError('Approved APK hash mismatch: cannot restore')
    with zipfile.ZipFile(apk) as archive:
        matches = [entry for entry in archive.infolist() if entry.filename == 'assets/index.html']
        if len(matches) != 1 or matches[0].file_size > MAX_HTML:
            raise ValueError('Unexpected approved APK HTML asset')
        html = archive.read(matches[0]).decode('utf-8')
    matches = re.findall(MARKER, html, re.S)
    if len(matches) != 1:
        raise ValueError('Expected a single embedded commentary dataset')
    embedded = matches[0]
    obj = json.loads(embedded)
    if obj.get('edition') != '1.0.0' or obj.get('approved') is not False or len(obj.get('records', [])) != 6236:
        raise ValueError('Unexpected commentary edition or metadata')
    # Original importer used compact UTF-8 JSON. HTML embedding escaped literal
    # '<' as a Unicode escape; reserialization reverses this without editing records.
    candidates = [embedded.encode('utf-8'), json.dumps(obj, ensure_ascii=False, separators=(',', ':')).encode('utf-8')]
    for raw in candidates:
        if hashlib.sha256(raw).hexdigest() == tafsir_digest:
            destination = pathlib.Path(destination)
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_bytes(raw)
            print('PASS approved 8.6.7 APK and pinned commentary SHA-256; original review status preserved.')
            return
    raise ValueError('Pinned commentary hash mismatch: cannot restore')

if __name__ == '__main__':
    if len(sys.argv) != 3:
        raise SystemExit('Usage: restore-approved-tafsir.py APK OUTPUT_JSON')
    recover(sys.argv[1], sys.argv[2])
