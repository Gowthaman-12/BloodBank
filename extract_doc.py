import sys
from zipfile import ZipFile
from pathlib import Path
from xml.etree import ElementTree as ET
sys.stdout.reconfigure(encoding='utf-8')
ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
p = Path('blood bank web.docx')
with ZipFile(p,'r') as z:
    xml = z.read('word/document.xml')
root = ET.fromstring(xml)
for par in root.findall('.//w:p', ns):
    texts = [t.text for t in par.findall('.//w:t', ns) if t.text]
    if texts:
        print(''.join(texts))
