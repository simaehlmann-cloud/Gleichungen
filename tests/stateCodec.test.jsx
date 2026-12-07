import { decodeState } from '../src/lib/stateCodec.js';
import { parseEquation } from '../src/lib/parser.js';
export default function(t) {
 const valid='einzeln|umformen|algebra|1|I!2,3,0:8,1,0*ak-2;0,3,0:6,1,0';
 t('Alter Aufgabenstand bleibt lesbar',decodeState(valid).scales[0].prot.length===2);
 for(const [name,value] of [['Nenner null',valid.replace('2,3','2/0,3')],['NaN',valid.replace('2,3','NaN,3')],['Modus',valid.replace('einzeln','falsch')],['Zu groß',valid+'x'.repeat(250001)],['Fehlende Schale',valid.replace(':8,1,0','')],['Unbekannte Notiz',valid.replace('ak-2','z')]]) {let rejected=false;try{decodeState(value)}catch{rejected=true}t(name,rejected);}
 let rejected=false;try{parseEquation('('.repeat(3000)+'x=1')}catch{rejected=true}t('Überlange Gleichung',rejected);
}
