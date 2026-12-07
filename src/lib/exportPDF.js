import { Capacitor, registerPlugin } from '@capacitor/core';
const android = registerPlugin('WaageExport');
const ios = registerPlugin('WaageStore');
export async function exportPDF(pdf) {
  const platform = Capacitor.getPlatform();
  if (platform === 'android' || platform === 'ios') {
    const name = platform === 'android' ? 'WaageExport' : 'WaageStore';
    if (!Capacitor.isPluginAvailable(name)) throw new Error('Native export unavailable');
    const result = await (platform === 'android' ? android : ios).sharePDF({pdf});
    return result?.completed === false ? 'cancelled' : 'shared';
  }
  const file = new File([pdf], 'waagemodell.pdf', {type:'application/pdf'});
  if (navigator.canShare?.({files:[file]})) { await navigator.share({files:[file]}); return 'shared'; }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a'); a.href=url; a.download=file.name;
  document.body.appendChild(a); try { a.click(); } finally { a.remove(); setTimeout(()=>URL.revokeObjectURL(url), 60000); }
  return 'requested';
}
export function exitAndroid() { return android.exit(); }
