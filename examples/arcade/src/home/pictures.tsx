import { component } from 'dawnwing'

/** The pictures on the doors. The interesting part is at the bottom, and the words are at the top. */

export const PlanePicture = component(() => (
  <svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <g fill="#ffffff" opacity="0.75">
      <rect x="20" y="330" width="150" height="40" rx="20" />
      <rect x="52" y="306" width="76" height="46" rx="23" />
      <rect x="290" y="250" width="110" height="30" rx="15" />
    </g>
    <path fill="#7fc3e6" d="M0 690h60v-60h70v40h50v-90h60v70h70v-40h90v190H0z" />
    <path fill="#ff8a5c" d="M40 620h96v180H40z" />
    <path fill="#d9633a" d="M112 620h24v180h-24zM32 606h112v16H32z" />
    <path fill="#ffd9a8" d="M54 642h16v18H54zm28 0h16v18H82zm-28 40h16v18H54zm28 0h16v18H82zm-28 40h16v18H54zm28 0h16v18H82z" />
    <path fill="#e8628a" d="M270 540h96v260h-96z" />
    <path fill="#ba3f66" d="M342 540h24v260h-24zM262 526h112v16H262z" />
    <path fill="#ffc9da" d="M284 562h16v18h-16zm28 0h16v18h-16zm-28 40h16v18h-16zm28 0h16v18h-16zm-28 40h16v18h-16zm28 0h16v18h-16zm-28 40h16v18h-16zm28 0h16v18h-16z" />
    <path fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 14" d="M-10 560c60 60 90-70 130-90" />
    <g transform="translate(130 410) rotate(-12)">
      <path fill="#c4d6e2" d="M8 40l84 12-28 38z" />
      <path fill="#ffffff" d="M0 8l150 44-108 10z" />
      <path fill="#e4eef4" d="M42 62l108-10-86 38z" />
    </g>
    <path fill="#3b8f6b" d="M0 776h400v24H0z" />
  </svg>
))

export const PoolPicture = component(() => (
  <svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <path fill="#138590" d="M0 400c60-34 140 30 210 0s130-26 190 6v394H0z" />
    <path fill="#0c5059" d="M0 610c70-30 130 26 220 0s120-20 180 4v186H0z" />
    <g transform="translate(110 490)">
      <path fill="#ff7a59" d="M0-66C10-30 26-24 63-20 34 4 32 18 39 53 8 34-8 34-39 53c7-35 5-49-24-73C-26-24-10-30 0-66z" stroke="#ff7a59" stroke-width="16" stroke-linejoin="round" />
      <circle cx="-13" cy="-6" r="6" fill="#4b150a" />
      <circle cx="13" cy="-6" r="6" fill="#4b150a" />
      <path d="M-9 10q9 9 18 0" fill="none" stroke="#4b150a" stroke-width="5" stroke-linecap="round" />
    </g>
    <g transform="translate(285 565)">
      <path fill="#ffd166" d="M-62 26C-62-30-34-62 0-62s62 32 62 88L22 46h-44z" />
      <path fill="none" stroke="#d99a1c" stroke-width="7" stroke-linecap="round" d="M0-42v72M-24-34l11 64M24-34l-11 64" />
    </g>
    <g transform="translate(110 690)">
      <circle r="58" fill="#b79cf2" />
      <circle r="58" fill="none" stroke="#8a68d6" stroke-width="10" stroke-dasharray="4 20" stroke-linecap="round" />
      <circle r="17" fill="#8a68d6" />
    </g>
    <g fill="#ffffff" opacity="0.4">
      <circle cx="230" cy="430" r="12" />
      <circle cx="254" cy="396" r="7" />
      <circle cx="205" cy="680" r="9" />
      <circle cx="345" cy="710" r="14" />
    </g>
  </svg>
))

export const ShiftPicture = component(() => (
  <svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <path fill="#1c1630" d="M0 800l150-250h100l150 250z" />
    <path fill="#3b2f58" d="M0 300l150 90v160L0 800zM400 300l-150 90v160l150 250z" />
    <path fill="#54457a" d="M150 390h100v160H150z" />
    <path stroke="#2a2140" stroke-width="5" fill="none" d="M0 425l150 25M0 550l150-40M400 425l-150 25M400 550l-150-40M60 336v364M340 336v364M105 363v262M295 363v262" />
    <path fill="#ffcf5c" opacity="0.18" d="M200 330l130 290H70z" />
    <path fill="#ffcf5c" d="M172 330h56l-10-20h-36z" />
    <g transform="translate(200 520)">
      <path fill="#d95b43" d="M-52-20h104v84H-52z" />
      <path fill="#a93d2a" d="M22-20h30v84H22z" />
      <path fill="#9aa7bd" d="M-40-84h80v56h-80z" />
      <path fill="#1c1630" d="M-30-72h60v30h-60z" />
      <path fill="#ff5b5b" d="M-20-64h14v14h-14zM8-64h14v14H8z" />
      <path fill="#9aa7bd" d="M-78-10h20v56h-20zM58-10h20v56H58zM-40 70h26v34h-26zM14 70h26v34H14zM-4-104h8v18h-8z" />
      <circle cy="-108" r="8" fill="#ff5b5b" />
    </g>
    <path fill="#12b5a6" d="M176 800l10-88h28l10 88z" />
    <path fill="#0b8478" d="M190 690h20v30h-20z" />
  </svg>
))
