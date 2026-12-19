// Exercise photography: generated newspaper-style images for every demo lift,
// with keyword mapping so real Hevy exercise names resolve too, and a fallback.
const MAP=[
 [/romanian|rdl|stiff.?leg/i,'romanian-deadlift'],
 [/incline.*(bench|press)/i,'incline-bench-press'],
 [/bench press|chest press/i,'bench-press'],
 [/lat pull|pulldown|pull.?up|chin/i,'lat-pulldown'],
 [/leg press/i,'leg-press'],
 [/overhead press|shoulder press|military/i,'overhead-press'],
 [/lateral raise|side raise/i,'lateral-raise'],
 [/triceps|pushdown|skull|dip/i,'triceps-pushdown'],
 [/curl/i,'bicep-curl'],
 [/row/i,'barbell-row'],
 [/deadlift/i,'deadlift'],
 [/squat|lunge|leg extension|leg curl/i,'squat'],
];
export function exerciseImage(title=''){
 const hit=MAP.find(([re])=>re.test(title));
 return hit?`images/exercises/${hit[1]}.webp`:'images/chalk-logbook.webp';
}
export function exerciseImg(title='',cls='ex-thumb'){
 const esc=String(title).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 return `<img class="${cls}" src="${exerciseImage(title)}" alt="${esc}" loading="lazy" onerror="this.onerror=null;this.src='images/chalk-logbook.webp'">`;
}
