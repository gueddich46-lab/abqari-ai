import hashlib
import importlib.util
import json
import pathlib
import tempfile
import zipfile

spec = importlib.util.spec_from_file_location('restore', pathlib.Path(__file__).with_name('restore-approved-tafsir.py'))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

with tempfile.TemporaryDirectory() as tmp:
    root = pathlib.Path(tmp)
    data = {'edition': '1.0.0', 'approved': False, 'records': [{'text': 'مثال < عنصر'}] * 6236}
    raw = json.dumps(data, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    apk = root / 'fixture.apk'
    out = root / 'snapshot.json'
    with zipfile.ZipFile(apk, 'w') as archive:
        payload = raw.decode().replace('<', '\\u003c')
        archive.writestr('assets/index.html', '<script type="application/json" id="tafsir-review-data">'+payload+'</script>')
    apk_hash = module.sha256_file(apk)
    data_hash = hashlib.sha256(raw).hexdigest()
    module.recover(apk, out, apk_hash, data_hash)
    assert out.read_bytes() == raw
    for a, b in [('0'*64, data_hash), (apk_hash, '0'*64)]:
        try:
            module.recover(apk, out, a, b)
        except ValueError:
            pass
        else:
            raise AssertionError('Mismatch was not rejected')
        assert out.read_bytes() == raw
    print('PASS synthetic embedded JSON round trip and both mismatch guards (no real religious data tested locally).')
