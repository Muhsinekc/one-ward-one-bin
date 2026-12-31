// Original illustrated streetscape. Distances are illustrative.
const palm = (
  x,
  y,
  s,
  lean = 0,
) => `<g transform="translate(${x} ${y}) scale(${s}) rotate(${lean})"><path fill="#795039" d="M-7 0Q15-82 0-143Q23-81 6 0Z"/><path d="M3-142Q18-83-1 0" stroke="#97693c" stroke-width="4" fill="none"/>
<g transform="translate(0 -140)">${[-168, -133, -99, -58, -19, 22, 51].map((a, i) => `<path transform="rotate(${a}) scale(${i % 2 ? 0.85 : 1} 1)" fill="${['#175c46', '#267953', '#368a52'][i % 3]}" d="M0 0Q40-35 71 14L52 4 45-5 47 4 32-1 26-9 27-2Q13-5 0 0"/>`).join('')}<circle r="6" cy="4" fill="#89542e"/></g></g>`
const house = (x, y, s, c) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path fill="${c}" d="M0 0V-54L32-84 64-54H125V0Z"/><path fill="#efae73" d="M64-54H125V0H64Z"/><path fill="#bb5631" d="M32-86H104L137-49H63Z"/><path fill="#863d25" d="M-10-47L32-92 76-47H65L32-79 1-47Z"/><path d="M50-77H108M57-69H117M65-61H124" stroke="#e37c47" stroke-width="3"/><path fill="#195546" d="M12-34H29V-13H12ZM38 0V-34H55V0M79-34H106V-13H79Z"/><path d="M20-34V-13M92-34V-13" stroke="#ffdb98" stroke-width="3"/><circle fill="#935339" cx="32" cy="-55" r="5"/></g>`
const shrubs = (n, offset, y, c) =>
  Array.from(
    { length: n },
    (_, i) =>
      `<circle fill="${c}" cx="${offset + 29 * i}" cy="${y - Math.sin(i * 17) * 10}" r="${20 + 7 * Math.cos(i * 10)}"/>`,
  ).join('')
const wheel = (x) =>
  `<g transform="translate(${x} 0)"><g class="wheelSpin"><circle r="16" fill="#182f32"/><circle fill="#577478" r="11"/><circle fill="#f4f4de" r="8"/><circle fill="#1f4748" r="3"/><path stroke="#71898a" stroke-width="2" d="M0-5V-8M0 5V8M5 0H8M-5 0H-8"/></g></g>`
export const street = `<svg class="street" preserveAspectRatio="none" viewBox="0 0 860 300" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<defs>
<linearGradient id="sky" x2="0" y2="1"><stop stop-color="#aee1da"/><stop offset=".62" stop-color="#fff1bf"/></linearGradient>
<linearGradient id="fade"><stop stop-color="#fdf5d9"/><stop offset=".18" stop-color="#fdf5d9"/><stop offset="1" stop-color="#fdf5d9" stop-opacity="0"/></linearGradient>
<pattern id="dash" width="85" height="5" patternUnits="userSpaceOnUse"><path d="M0 2H48" stroke="#ffe9af" stroke-width="3"/></pattern>
</defs>
<rect width="860" height="300" fill="url(#sky)"/>
<circle cx="540" cy="96" r="73" fill="#fff1be" opacity=".4"/><circle cx="540" cy="96" r="54" fill="#ffce61"/>
<g fill="#fff9dd" opacity=".9"><path d="M102 62q6-17 29-13 21-41 63-7 37-3 49 20Z"/><path d="M575 77q12-16 29-12 18-30 42-5 24-4 33 17Z"/><path d="M316 94q10-17 26-12 19-22 38 0 22-4 28 12Z"/></g>
<path d="M404 60q10-3 14 6 3-10 13-11M450 39q7-2 10 4 3-7 9-8M478 77q7-2 10 4 3-7 9-8" fill="none" stroke="#21544c" stroke-linecap="round" stroke-width="2.6"/>
<path fill="#7db9a0" d="M0 155Q91 89 165 112T330 120Q415 74 500 121T650 101T860 111V187H0Z"/>
<path fill="#499c7b" d="M0 140Q130 167 214 122T405 137Q476 159 610 123T860 130V180H0Z"/>
${shrubs(31, 0, 165, '#27775f')}
<path fill="#75c4b7" d="M0 161H860V230H0Z"/>
<path d="M352 166H620M420 175H591M454 188H540M615 184H681M289 192H380M182 177H285" stroke="#ffe3a2" stroke-width="3" stroke-linecap="round"/>
<g transform="translate(562 174) scale(.63)"><path d="M0 0Q55 7 117-2L101 10H14Z" fill="#553927"/><path fill="#dba657" d="M12 0Q14-33 57-32T102 0Z"/><path d="M25-7V-15H90V-7" fill="#2d5146"/></g>
${palm(247, 195, 0.85, -12)}${palm(308, 197, 1.04, 12)}${palm(724, 189, 0.86, -12)}
${house(180, 203, 0.74, '#ffdfa0')}${house(299, 208, 1.04, '#ffedc3')}
<g transform="translate(680 192)"><path d="M0 0V-59H145V0" fill="#ffe8a4"/><path d="M-10-58L22-92H118L155-58Z" fill="#176154"/><path d="M22-85H111L127-65H7Z" fill="#497881"/><path d="M49-85L41-65M84-85L89-65M17-75H119" stroke="#b1d9cd" fill="none" stroke-width="2"/><path fill="#214a43" d="M11 0V-39H58V0M77 0V-39H124V0"/><path d="M9-39H60M75-39H126" stroke="#e39649" stroke-width="7"/></g>
${palm(822, 216, 1.26, -8)}${palm(801, 215, 0.81, 16)}
${shrubs(15, 0, 213, '#529343')}${shrubs(9, 651, 211, '#47853d')}
<path fill="#a4c762" d="M0 203Q275 220 450 201T860 200V300H0Z"/>
<path fill="#e4bf78" d="M0 222H860V278H0Z"/>
<path fill="#48605d" d="M0 227H860V273H0Z"/><rect y="250" width="860" height="5" fill="url(#dash)"/>
<g transform="translate(371 224)"><path d="M0 0V-91" stroke="#594533" stroke-width="6"/><path d="M-30-91H30L40-79 30-67H-30Z" fill="#ffca50" stroke="#6e592f" stroke-width="2"/><path stroke="#51442b" stroke-width="4" fill="none" d="M-15-79H19M11-86L20-79 11-72"/></g>
${[220, 250, 280, 310].map((x, i) => `<g class="roadBin bin${i}" transform="translate(${x} 222)"><path d="M0-34H24L21 0H3Z" fill="${['#176b49', '#2a6b99', '#b45581', '#d37420'][i]}"/><rect x="-2" y="-36" width="28" height="5" rx="2" fill="#233f38"/><circle cx="5" r="3" fill="#193e39"/><circle cx="19" r="3" fill="#193e39"/><path d="M7-22H18" stroke="white" stroke-width="4"/></g>`).join('')}
<g class="loadParcel"><rect x="-14" y="-19" width="28" height="22" rx="6" fill="#f5d187" stroke="#70462e" stroke-width="2"/><path d="M-4-19H4V-10L0-13L-4-10Z" fill="white"/></g><g class="lorry"><ellipse cx="89" cy="14" rx="107" ry="5" fill="#152c2d" opacity=".35"/>
<path fill="#1f3736" d="M-8-21H182V-2H-8Z"/>
<path fill="#105344" d="M-8-82H113V-13H0L-18-34Z"/><path class="truckPaint" fill="#19855d" d="M0-85H110V-24H3L-6-40Z"/>
<path class="truckRail" d="M0-80H109M12-74V-31M99-74V-31" fill="none" stroke="#56bc81" stroke-width="5"/>
<path d="M-15-74L-21-39-5-19" stroke="#f2a52b" fill="none" stroke-width="7"/>
<g transform="translate(54 -53)" fill="#efffd7"><path id="recycleArm" d="M-17-11L-10-23Q-6-29 0-26L9-11 15-14 11 0 -3-4 3-7 -5-20 -10-9Z"/><use href="#recycleArm" transform="rotate(120)"/><use href="#recycleArm" transform="rotate(240)"/></g>
<path d="M116-64Q116-69 122-69H155Q160-69 163-63L177-33 183-29V-9H116Z" fill="#ffb733"/><path d="M120-67H157L161-60H121Z" fill="#ffe08b"/>
<path d="M125-59H154L166-34H125Z" fill="#1a464b"/><path d="M130-56H151L159-38H130Z" fill="#82c7c1"/><path d="M134-56H146L130-40V-51Z" fill="#ddf5d9"/>
<path d="M127-29H137M163-45H175V-53" stroke="#193f3f" fill="none" stroke-width="4"/><path d="M174-24H184" stroke="#fff7d5" stroke-width="7"/><rect x="168" y="-12" rx="3" width="21" height="10" fill="#264442"/>
<path d="M2-13H110" stroke="#ffc447" stroke-width="4" stroke-dasharray="13 7"/>
${wheel(22)}${wheel(58)}${wheel(143)}</g>
${shrubs(8, 0, 301, '#226c4c')}${shrubs(6, 737, 302, '#124c3c')}
<rect width="210" height="300" fill="url(#fade)"/></svg>`
