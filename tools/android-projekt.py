from pathlib import Path
import shutil
import xml.etree.ElementTree as ET
root = Path('android/app/src/main')
java = root / 'java/de/schule/waagemodell'
for name in ('MainActivity.java', 'WaageExportPlugin.java'):
    shutil.copyfile(Path('res/android') / name, java / name)
res = root / 'res'
for density in ('mdpi','hdpi','xhdpi','xxhdpi','xxxhdpi'):
    dest = res / ('mipmap-' + density)
    dest.mkdir(exist_ok=True)
    for name in ('ic_launcher','ic_launcher_round','ic_launcher_foreground'):
        for old in dest.glob(name+'.*'):
            old.unlink()
        shutil.copyfile(Path('res/android') / density / (name+'.png'), dest / (name+'.png'))
# Replace generated adaptive icons with our own foreground and background.
for name in ('ic_launcher','ic_launcher_round'):
    dest = res / 'mipmap-anydpi-v26' / (name+'.xml')
    dest.parent.mkdir(exist_ok=True)
    dest.write_text('<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@android:color/white"/><foreground android:drawable="@mipmap/ic_launcher_foreground"/></adaptive-icon>')
paths = res / 'xml/file_paths.xml'
tree = ET.parse(paths)
if not any(x.get('name') == 'waage_worksheets' for x in tree.getroot()):
    ET.SubElement(tree.getroot(), 'cache-path', {'name':'waage_worksheets','path':'worksheets/'})
tree.write(paths, encoding='utf-8', xml_declaration=True)
