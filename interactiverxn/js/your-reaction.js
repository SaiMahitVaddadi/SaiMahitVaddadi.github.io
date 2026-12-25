// "Your own reaction" without a server: number the atoms if needed, infer the arrows, draw them.
import { inferFlow } from './arrows.js';
import { autoMap, isMapped, balanceMessage } from './automap.js';
import { readSide, splitReaction } from './arrows.js';
import { showFlow } from './mechanism.js';

// say(text, isError) writes the status line next to the box the visitor used
export async function inferInBrowser(smi, label, say) {
  let RD;
  say('Loading the chemistry engine (about 7 MB, once)…');
  try { RD = await window.IRXN.loadRDKit(); } catch { say('This copy of the site does not carry RDKit.js, so new reactions cannot be worked out here. Pick one of the examples instead.', true); return false; }
  say('Working out the arrows…');
  await new Promise((r) => setTimeout(r, 20)); // let the line above paint before the search starts
  try {
    let text = smi.trim().split(/\s+/)[0].replace('<=>', '>>'), how = 'Your own atom map was used as given.', mapLabel = 'Your map';
    const p = splitReaction(text);
    const msg = balanceMessage(readSide(RD, p.reactants, 'reactants'), readSide(RD, p.products, 'products'));
    if (msg) { say(msg, true); return false; }
    if (!isMapped(RD, text)) {
      const m = autoMap(RD, text);
      text = m.smiles; mapLabel = 'Simplest map (not checked)';
      how = 'Atoms were matched automatically by changing the fewest bonds. That is a guess and has not been checked.'
        + (m.ties > 1 ? ` ${m.ties}${m.ties >= 50 ? ' or more' : ''} different answers tie; this is one of them.` : '')
        + (m.finished ? '' : ' The search ran out of time, so a simpler match may exist.')
        + ' Add your own map numbers to be sure.';
    }
    const flow = inferFlow(RD, text);
    showFlow(flow, label || 'Your reaction', text, mapLabel);
    say(how);
    return true;
  } catch (e) {
    say(e && e.message ? e.message : String(e), true);
    return false;
  }
}
