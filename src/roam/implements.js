// Front elevations for the portable workshop and the field atlas.
export const icon={
  stool:'<path d="M18 26l-5 19 5 2 8-20m17-2 3 18 5-1-1-19M30 28v22l5-1 3-23"/><path d="m9 17 22 8 22-8v7l-21 8-23-8z"/><path fill="#e9d4ad" d="M9 17l22-7 22 7-22 8z"/><path d="m17 15 22 7M26 12l21 7"/>',
  bench:'<path d="M9 26v15l5 2 2-16m33-6v14l4-1V20M22 30v19l5-1 2-18m9-5v14l4-1V22"/><path d="M4 21v7l18 7 36-13v-7L22 28z"/><path fill="#e9d4ad" d="m4 21 37-13 17 7-36 13z"/><path d="M12 24 50 11M22 28v7"/>',
  fork:'<path d="M7 44l22-19L33 6l6 1-2 15L54 18l1 6-21 6L12 49Z"/><path d="m11 46 22-20 3-18m-3 18 19-4"/>',
  crate:'<path d="M5 15 35 7l22 10-30 11Z" fill="#755338"/><path d="m5 15 22 10 30-8v24l-30 9L5 38z"/><path d="M5 15v-3l22 10 30-8v4l-30 9zm0 17 22 11 30-9v6l-30 10L5 38z" fill="#edcd8c"/><path d="M27 26v23M6 24l21 11 30-9M11 19v17m39-13v17" fill="none"/><path d="m33 28 16-5m-16 14 13-4M8 14l27-7 19 8" stroke="#ffe0a0" fill="none"/>',
  trunk:'<path d="M4 18q0-6 8-7l31-4 14 9v24l-36 9-17-9z"/><path d="M4 19v-3l36-8 17 7v6L21 30Z" fill="#ecd49d"/><path d="m4 23 17 11 36-9M21 26v23m8-3V24L13 14m36 27V19L32 10" fill="none"/><path d="m35 29 7-2v8l-7 1zM9 29l7 4v4l-7-3z" fill="#e2b566"/>',
  broom:'<path d="M9 5Q6 7 9 10l25 27 5-4L12 5z"/><path d="M30 28q6-6 11-3l17 10-17 18q-10-15-11-25Z" fill="#dda452"/><path d="m32 35 12-9M34 39l14-11m-9 8 6 11m-2-16 10 8M10 7l15 17" fill="none" stroke-width="1.6"/>',
  tub:'<path d="M5 20q-8-1 0 8h5m47-8q8 1 0 8h-5M5 18l5 21c5 10 37 10 42 0l5-21Z" fill="#79958d"/><ellipse cx="31" cy="18" rx="26" ry="10" fill="#dcd7b7"/><ellipse cx="31" cy="19" rx="21" ry="6" fill="#637772"/><path d="M7 26q25 14 48 0M9 35q22 14 44 0" fill="none"/><path d="m18 30 2 11m4-9 1 11" stroke="#f8dfb4"/>',
  sawhorse:'<path d="M14 21 4 45l5 2 9-21 6 25h6l-9-32m20-4-5 23 5-1 4-17 9 21 5-1-10-28"/><path d="M3 19 47 7l12 5v6L15 30 3 25z"/><path d="m3 19 44-12 12 5-44 12Z" fill="#f3d491"/><path d="m14 24 1 6m7 8 31-9"/>',
  mallet:'<path d="M5 43q-1 7 7 7l31-26-7-7z"/><path d="M25 12 39 5l19 19v7l-14 8-19-18Z" fill="#dba368"/><path d="M25 12 39 5l19 19-14 7Z" fill="#f8d9a2"/><path d="M44 31v8M34 9l15 15m-17-5 7 7M10 45l18-15" fill="none"/>',
  bale:'<path d="m4 19 2 20 21 11 30-10 1-22L37 8Z" fill="#d6a249"/><path d="m4 19 33-11 21 10-31 11z" fill="#efcc70"/><path d="m27 29 1 21m7-3V26L13 16m36 26V21L29 11" fill="none"/><path d="m9 27 13 5m-11 2 13 5m-9 1 6 3m17-11 9-4m-8 12 7-3m-8-1 5-2M17 21l7-3m5 6 11-4" stroke-width="1.5"/>',
  desk:'<path d="M7 22v20l4 1 2-19m33-6v21h4l2-23M22 28v23h5l2-21m21-11 1 25 4-1V19"/><path d="M6 17v10l16 10 33-10V16Z"/><path d="M3 15 39 6l20 9v4L22 30 3 20Z" fill="#d59655"/><path d="M3 15 39 6l20 9-37 10Z" fill="#e8cc90"/><path d="M22 24v12m17-11v7m-10 0 4-1m11-3 4-1" fill="none"/>',
  pin:'<g transform="rotate(-31 31 28)"><rect x="0" y="25" width="62" height="6" rx="3"/><rect x="11" y="19" width="40" height="18" rx="5" fill="#d19458"/><path d="M17 23h27" stroke="#ffdd9a"/><path d="M20 32h22m-25-4h16" stroke-width="1.4"/></g>'
}
export const labels={stool:'Stool',bench:'Bench',fork:'Branch',crate:'Crate',trunk:'Trunk',broom:'Broom',
  tub:'Washtub',sawhorse:'Sawhorse',mallet:'Mallet',bale:'Hay bale',desk:'Desk',pin:'Rolling pin'}
export const print=k=>'<svg aria-hidden="true" viewBox="-2 0 66 56" fill="#b09873" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">'+icon[k]+'</svg>'
