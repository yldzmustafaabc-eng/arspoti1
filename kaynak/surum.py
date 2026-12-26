# Yayından önce çalıştır: her dosya adresine sürüm ekler, tarayıcı eski ve yeni dosyaları karıştıramaz.
import re, time, pathlib
b = pathlib.Path(__file__).resolve().parent.parent / 'beden'; v = time.strftime('%y%m%d%H%M')
a = b / 'app.js'; s = a.read_text()
s = re.sub(r"(from '\./[a-z]+\.js)(\?v=\d+)?'", rf"\1?v={v}'", s); s = re.sub(r"(new Worker\('\./[a-z]+\.js)(\?v=\d+)?'", rf"\1?v={v}'", s); a.write_text(s)
h = b / 'index.html'; t = h.read_text(); h.write_text(re.sub(r'src="\./app\.js(\?v=\d+)?"', f'src="./app.js?v={v}"', t)); print(v)
