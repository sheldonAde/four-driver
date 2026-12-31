const drawings={
  wheel:'<circle cx="12" cy="12" r="9.4"/><circle cx="12" cy="12" r="2.5"/><path d="M3 10.5l6.7 1.1m4.6 0 6.7-1.1m-9 4V21"/>',
  crew:'<circle cx="12" cy="7.3" r="3.6"/><path d="M5.9 20.3v-1.6a6.1 6.1 0 0 1 12.2 0v1.6M6.3 5.5a3.35 3.35 0 0 0-.8 6.5M17.7 5.5a3.35 3.35 0 0 1 .8 6.5m.6 1.4a5 5 0 0 1 3.5 4.8v1M4.9 13.4a5 5 0 0 0-3.5 4.8v1"/>',
  seat:'<path d="M2.6 10.4 5 5.5a2.5 2.5 0 0 1 2.2-1.2h9.6A2.5 2.5 0 0 1 19 5.5l2.4 4.9m-18.8 0h18.8v7.9H2.6Zm.5 8v1.9m17.8-1.9v1.9M1.4 8.7h2.1m17 0h2.1M6.2 14.3h2m7.6 0h2"/>',
  back:'<path d="M20.5 12H4m7-7-7 7 7 7"/>',
  arrow:'<path d="M4 12h16M13 5l7 7-7 7"/>',
  key:'<circle cx="8.2" cy="15.8" r="5.3"/><path d="m12 12 9-9m-4 4 3 3M6.9 17h.33"/>',
  lab:'<rect x="3.1" y="6" width="17.8" height="12" rx="2"/><path d="M7 6V3.5m10 17V18m-9-4 2-3.9 2 4 2-4 2 4"/>',
  horn:'<path d="M3 10h5l7-6v16l-7-6H3Zm15.7-1.7a5 5 0 0 1 0 7.4M21 5.6a9.2 9.2 0 0 1 0 12.8"/>',
  mute:'<path d="M2 10h5l7-6v16l-7-6H2Zm15 0 5 5m-5 0 5-5"/>',
  slow:'<circle cx="12" cy="12" r="9.6"/><path d="M12 6v6l-4 2"/>',
  help:'<circle cx="12" cy="12" r="9.5"/><path d="M8.6 8.5a3.6 3.4 0 0 1 7-.1c0 3.1-3.6 2.7-3.6 5.1m0 3.7v.3"/>',
  copy:'<rect x="8.5" y="8.7" width="12.8" height="12.5" rx="2.2"/><path d="M5.7 15.4H4.5a2 2 0 0 1-2-2V4.8a2 2 0 0 1 2-2H13a2 2 0 0 1 2 2v1"/>',
  sliders:'<path d="M3 6h3m4 0h11M3 12h10m4 0h4M3 18h5m4 0h9"/><circle cx="8" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="10" cy="18" r="2"/>',
  reset:'<path d="M3.3 10a8.9 8.9 0 1 1 1.4 7M3 4v6h6"/>',
  hill:'<path d="M2 19.5 11.5 4 22 19.5H2ZM8 10l3.5 3 3.6-3"/>',
  view:'<path d="M2 12c4.6-9.3 15-9.3 20 0-5 9.3-15.4 9.3-20 0Z"/><circle cx="12" cy="12" r="3.6"/>',
  grip:'<path d="M7.8 12V5a1.8 1.8 0 0 1 3.6 0v5-7a1.8 1.8 0 0 1 3.6 0v7-5a1.7 1.7 0 0 1 3.4 0v6-3a1.55 1.55 0 0 1 3.1 0v7.2c.1 10-11.2 8.1-14 5.1l-5-6.4c-1.7-2.1 1.2-4.3 3-2.7l2.3 2.3"/>',
  gas:'<path d="m9 3 8-.7a1.7 1.7 0 0 1 1.8 2L17 19.2l-1.6 1.4-7.3 1c-1.3.2-2.2-1.1-1.9-2.3L8 4Zm2.7 4-1.3 10m4.3-10-1.2 10"/>',
  pedal:'<rect x="2" y="4" width="8.2" height="16" rx="2"/><rect x="14" y="4" width="8" height="16" rx="2"/><path d="M5 8h2.2M5 12h2.2M5 16h2.2M17 8h2m-2 4h2m-2 4h2"/>',
  gear:'<path d="M5 6v12m7-12v6m7-6v12M5 12h14"/><circle cx="5" cy="4.7" r="1.6"/><circle cx="19" cy="4.7" r="1.6"/><circle cx="12" cy="4.7" r="1.6"/><circle cx="5" cy="19" r="1.6"/><circle cx="19" cy="19" r="1.6"/>',
  check:'<path d="M4 12l5.4 5.4L21 5.8"/>',
  close:'<path d="m5 5 14 14M19 5 5 19"/>',
  flag:'<path d="M4 21V3c5.9-3.7 9 3.4 16 0v10c-7 3.4-10.3-3.7-16 0"/>',
  leave:'<path d="M11 3H4v18h7M10 12h11m-5-5 5 5-5 5"/>',
  clock:'<circle cx="12" cy="13" r="8.2"/><path d="M10 2h4m-2 3V2m-6 5L4 5m8 8 3-4"/>',
  cone:'<path d="M2 21h20M5 21l5-18h4l5 18M8 10h8m-9.6 6h11.2"/>',
  link:'<path d="m8.5 9-4 4a4.6 4.6 0 0 0 6.5 6.5l4-4M15.5 15l4-4A4.6 4.6 0 0 0 13 4.5l-4 4m-.5 7 7-7"/>'
}
export type Icon=keyof typeof drawings
export const icon=(name:Icon)=>'<svg class="icon i-'+name+'" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">'+drawings[name]+'</svg>'
export const glyphs:Icon[]=['gas','pedal','wheel','gear']
export const corner=(act:string,i:Icon,title:string,short=false)=>'<button type="button" data-act="'+act+'" title="'+title+'" aria-label="'+title+'" class="small'+(short?' compact':'')+'">'+icon(i)+(short?'':title)+'</button>'
