// The Jog4UrGrog mascot and logo. Used by the app, and by tools that draw the icon and share picture.
const I = '#161D3F', R = '#C4402C', Y = '#FFCB3D';
const shoe = t => `<g transform="${t}"><path d="M-9-9H9L25 1C31 5 29 12 23 12H-9Z" fill="#fff" stroke="${I}" stroke-width="5" stroke-linejoin="round"/><path d="M1 1l7-5M8 5l7-5" stroke="${R}" stroke-width="3.5" stroke-linecap="round"/></g>`;
const FACE = {
  happy: `<path d="M102 128v11" stroke-width="8"/><path d="M103 153c7 12 28 12 35 0z" fill="#fff" stroke-width="5"/>`,
  tired: `<path d="M95 126l13 6-13 6" stroke-width="5.5"/><path d="M108 161c5-9 20-9 25 0z" fill="${R}" stroke-width="5"/>`
};
export const runner = (mood = 'happy', extra = '') => `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${mood === 'happy' ? `<path d="M4 98H34M-6 124H22M8 178H36" stroke="#fff" stroke-opacity=".8" stroke-width="6"/>` : `<path d="M186 70c-7 10-9 17-2 20 8 2 11-7 2-20zM202 104c-5 8-7 13-1 15 6 1 8-6 1-15z" fill="#9CD3F5" stroke="${I}" stroke-width="3.5"/>`}
<g transform="rotate(7 120 130)"><g stroke="${I}" stroke-width="10"><path d="M106 188L92 220 58 214"/><path d="M82 142L54 156 40 134"/></g>${shoe('translate(54 210) rotate(98)')}
<path d="M74 72H168L157 194H85Z" fill="${Y}"/><path d="M138 72H168L157 194H132Z" fill="#E9A81C"/>
<path d="M68 60C64 42 82 32 94 40 100 22 126 20 132 36 144 24 166 30 164 46 180 46 184 64 172 74L170 88C160 96 152 82 142 90 132 98 124 84 114 90 102 98 94 84 84 90 74 92 72 82 72 74Z" fill="#fff" stroke="${I}" stroke-width="5"/>
<path d="M72 76L83 196H159L170 76" stroke="${I}" stroke-width="7"/><path d="M75 104C62 96 50 98 42 88 40 100 48 108 58 110 50 114 48 122 40 124 54 130 68 124 77 114Z" fill="${R}" stroke="${I}" stroke-width="4"/><path d="M74 96H168L167 118H77Z" fill="${R}" stroke="${I}" stroke-width="4"/><path d="M92 107h.1M112 107h.1M132 107h.1M152 107h.1" stroke="#fff" stroke-width="6.500"/><circle cx="76" cy="107" r="6.500" fill="${R}" stroke="${I}" stroke-width="4"/>
<g stroke="${I}">${FACE[mood]}</g><path d="M118 118L130 126M146 138L165 146" stroke="${I}" stroke-width="4"/><path d="M125 124H150L147 139C143 147 131 147 128 139Z" fill="${I}" stroke="${I}" stroke-width="3"/><path d="M91 170l1 14" stroke="#fff" stroke-width="6" stroke-opacity=".8"/>
<g stroke="${I}" stroke-width="10"><path d="M134 194L166 206 160 236"/><path d="M160 144L190 156 202 130"/></g>${shoe('translate(162 238) rotate(-10)')}
<circle cx="40" cy="132" r="9" fill="#fff" stroke="${I}" stroke-width="5"/><circle cx="203" cy="127" r="9" fill="#fff" stroke="${I}" stroke-width="5"/></g>${extra}</g>`;
export const mascot = (mood, cls = '') => `<svg class="${cls}" aria-hidden="true" viewBox="-10 14 240 246">${runner(mood)}</svg>`;
export const track = (w, h, y) => `<path d="M0 ${y}C${w * .3} ${y - 40} ${w * .7} ${y - 40} ${w} ${y}V${h}H0Z" fill="#AE3422"/><path d="${[0, 48, 96].map(d => `M0 ${y + d}C${w * .3} ${y + d - 40} ${w * .7} ${y + d - 40} ${w} ${y + d}`).join('')}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="4"/>`;
export const scene = `<svg aria-hidden="true" viewBox="0 0 390 330" preserveAspectRatio="xMidYMid slice">${track(390, 330, 236)}<ellipse cx="200" cy="292" rx="92" ry="10" fill="#7F2214"/><g transform="translate(76 26) scale(1.04)">${runner('happy')}</g></svg>`;
export const logo = '<span class="logo" role="img" aria-label="Jog4UrGrog"><span aria-hidden="true">Jog<b>4</b>UrGrog</span></span>';
export const confetti = `<svg class="conf" aria-hidden="true" viewBox="0 0 320 130">${[[20, 30, 20, R], [52, 84, -30, Y], [84, 18, 50, '#2747C7'], [38, 116, 10, '#16806F'], [240, 16, -20, Y], [270, 70, 35, R], [298, 28, 15, '#16806F'], [286, 112, -40, '#2747C7'], [12, 74, 70, '#E4577A'], [306, 84, 60, '#E4577A']].map(([x, y, r, c]) => `<rect x="${x}" y="${y}" width="16" height="8" rx="2" fill="${c}" transform="rotate(${r} ${x} ${y})"/>`).join('')}</svg>`;
