from pathlib import Path
text = Path('doc_text.txt').read_text(encoding='utf-16')
Path('bloodbank_design.html').write_text(text, encoding='utf-8')
print('saved length', len(text))
