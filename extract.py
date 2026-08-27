import zipfile, re
path = r'd:\BLOODBANK\blood bank web.docx'
with zipfile.ZipFile(path) as z:
    for name in z.namelist():
        if name.endswith('document.xml'):
            data = z.read(name).decode('utf-8', errors='ignore')
            start = data.find('<body')
            end = data.find('</body>')
            if start != -1 and end != -1:
                print(data[start:end+7])
            break
