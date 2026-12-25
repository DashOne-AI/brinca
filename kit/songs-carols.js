// Three old carols in the public domain (Jingle Bells, Deck the Halls, Jolly Old Saint Nicholas), played fast.
import { tune } from './band.js';
export { band } from './band.js';
const T1 = 'E5 1,E5 1,E5 2,E5 1,E5 1,E5 2,E5 1,G5 1,C5 1.5,D5 .5,E5 4,F5 1,F5 1,F5 1.5,F5 .5,F5 1,E5 1,E5 1,E5 .5,E5 .5,';
const D1 = 'G5 1.5,F5 .5,E5 1,D5 1,C5 1,D5 1,E5 1,C5 1,D5 .5,E5 .5,F5 .5,D5 .5,E5 1.5,D5 .5,C5 1,B4 1,C5 2,';
const S1 = 'E5 1,E5 1,E5 1,E5 1,D5 1,D5 1,D5 2,C5 1,C5 1,C5 1,C5 1,E5 4,A4 1,A4 1,A4 1,A4 1,G4 1,G4 1,C5 2,';
const quick = (m, c) => ({ ...tune(m, c), sleigh: 1 });
export default {
  bpm: 200,
  turns: { jingle: 'halls', halls: 'nicholas', nicholas: 'jingle' },
  parts: {
    jingle: quick(T1 + 'E5 1,D5 1,D5 1,E5 1,D5 2,G5 2,' + T1 + 'G5 1,G5 1,F5 1,D5 1,C5 4', 'CCCCFCDGCCCCFCGC'),
    halls: quick(
      D1 +
        D1 +
        'D5 1.5,E5 .5,F5 1,D5 1,E5 1.5,F5 .5,G5 1,D5 1,E5 .5,F#5 .5,G5 1,A5 .5,B5 .5,C6 1,B5 1,A5 1,G5 2,G5 1.5,F5 .5,E5 1,D5 1,C5 1,D5 1,E5 1,C5 1,A5 .5,A5 .5,A5 .5,A5 .5,G5 1.5,F5 .5,E5 1,D5 1,C5 2',
      'CCGCCCGCGCDGCCFC',
    ),
    nicholas: quick(S1 + 'D5 1,C5 1,D5 1,E5 1,D5 4,' + S1 + 'D5 1,C5 1,D5 1,E5 1,C5 4', 'CGAEFCDGCGAEFCGC'),
  },
};
