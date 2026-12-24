<script setup lang="ts">
defineProps<{ variant: string }>()
</script>

<template>
  <div class="ai-sketch" aria-hidden="true" data-ai-sketch :data-ai-sketch-variant="variant">
    <svg class="ai-sketch__svg" viewBox="0 0 360 120" focusable="false">
      <template v-if="variant === 'agents'">
        <g class="ai-zoom">
          <rect x="16" y="16" width="206" height="88" rx="3" class="ai-stroke" />
          <line x1="16" y1="32" x2="222" y2="32" class="ai-stroke" />
          <rect x="26" y="42" width="36" height="52" rx="2" class="ai-fill-soft" />
          <line x1="32" y1="50" x2="54" y2="50" class="ai-stroke ai-thick" />
          <line x1="32" y1="58" x2="48" y2="58" class="ai-stroke ai-soft" />
          <line x1="32" y1="66" x2="52" y2="66" class="ai-stroke ai-soft" />
          <line x1="76" y1="46" x2="176" y2="46" class="ai-stroke ai-thick" />
          <line x1="76" y1="58" x2="204" y2="58" class="ai-stroke ai-soft" />
          <line x1="76" y1="66" x2="186" y2="66" class="ai-stroke ai-soft" />
          <rect x="76" y="78" width="50" height="16" rx="2" class="ai-fill-soft" />
          <rect x="134" y="78" width="58" height="16" rx="2" class="ai-fill-soft" />
          <g class="ai-pop" style="--delay: 120ms">
            <rect x="190" y="76" width="26" height="22" rx="5" class="ai-fill" />
            <line x1="203" y1="84" x2="203" y2="79" class="ai-stroke ai-cut" />
            <circle cx="203" cy="78" r="1.6" class="ai-cut-fill" />
            <circle cx="200" cy="87" r="1.2" class="ai-cut-fill" />
            <circle cx="206" cy="87" r="1.2" class="ai-cut-fill" />
            <line x1="199" y1="92" x2="207" y2="92" class="ai-stroke ai-cut" />
          </g>
        </g>
        <g class="ai-chat ai-slide" style="--delay: 780ms">
          <rect x="242" y="12" width="104" height="96" rx="3" class="ai-stroke" />
          <line x1="242" y1="28" x2="346" y2="28" class="ai-stroke" />
          <circle cx="254" cy="20" r="3" class="ai-fill" />
          <line x1="262" y1="20" x2="300" y2="20" class="ai-stroke ai-soft" />
          <g class="ai-pop" style="--delay: 1020ms">
            <rect x="250" y="38" width="62" height="15" rx="4" class="ai-fill-soft" />
            <line x1="256" y1="43" x2="292" y2="43" class="ai-stroke ai-soft" />
            <line x1="256" y1="48" x2="280" y2="48" class="ai-stroke ai-soft" />
          </g>
          <g class="ai-pop" style="--delay: 1180ms">
            <rect x="274" y="59" width="62" height="15" rx="4" class="ai-fill" />
            <line x1="280" y1="64" x2="316" y2="64" class="ai-stroke ai-cut" />
            <line x1="280" y1="69" x2="304" y2="69" class="ai-stroke ai-cut" />
          </g>
          <g class="ai-pop" style="--delay: 1340ms">
            <rect x="250" y="80" width="76" height="16" rx="3" class="ai-stroke" />
            <line x1="257" y1="88" x2="285" y2="88" class="ai-stroke ai-soft" />
            <circle cx="317" cy="88" r="3" class="ai-fill" />
          </g>
        </g>
      </template>

      <template v-else-if="variant === 'rag'">
        <g class="ai-pop">
          <rect x="10" y="20" width="86" height="80" rx="3" class="ai-stroke" />
          <line x1="20" y1="32" x2="66" y2="32" class="ai-stroke ai-thick" />
          <line x1="20" y1="43" x2="84" y2="43" class="ai-stroke ai-soft" />
          <line x1="20" y1="51" x2="74" y2="51" class="ai-stroke ai-soft" />
          <line x1="20" y1="59" x2="80" y2="59" class="ai-stroke ai-soft" />
          <line x1="20" y1="67" x2="62" y2="67" class="ai-stroke ai-soft" />
          <rect x="20" y="78" width="28" height="11" rx="2" class="ai-fill-soft" />
          <rect x="52" y="78" width="24" height="11" rx="2" class="ai-fill-soft" />
        </g>
        <g class="ai-pop" style="--delay: 260ms">
          <rect x="108" y="22" width="42" height="14" rx="7" class="ai-fill-soft ai-stroke" />
          <line x1="115" y1="29" x2="142" y2="29" class="ai-stroke ai-soft" />
        </g>
        <g class="ai-pop" style="--delay: 420ms">
          <rect x="114" y="46" width="46" height="14" rx="7" class="ai-fill-soft ai-stroke" />
          <line x1="121" y1="53" x2="152" y2="53" class="ai-stroke ai-soft" />
        </g>
        <g class="ai-pop" style="--delay: 580ms">
          <rect x="106" y="70" width="48" height="14" rx="7" class="ai-fill-soft ai-stroke" />
          <line x1="113" y1="77" x2="146" y2="77" class="ai-stroke ai-soft" />
        </g>
        <g class="ai-pop" style="--delay: 700ms">
          <rect x="178" y="16" width="92" height="90" rx="3" class="ai-fill-soft ai-stroke" />
          <rect x="188" y="26" width="74" height="70" rx="2" class="ai-stroke" />
          <line x1="198" y1="38" x2="250" y2="38" class="ai-stroke ai-thick" />
          <line x1="198" y1="49" x2="244" y2="49" class="ai-stroke ai-soft" />
          <line x1="198" y1="57" x2="250" y2="57" class="ai-stroke ai-soft" />
          <line x1="198" y1="65" x2="236" y2="65" class="ai-stroke ai-soft" />
          <line x1="198" y1="73" x2="248" y2="73" class="ai-stroke ai-soft" />
          <rect x="198" y="82" width="44" height="7" rx="2" class="ai-fill" />
        </g>
        <line x1="180" y1="26" x2="274" y2="26" class="ai-scan-line ai-scan-y" style="--delay: 920ms" />
        <g class="ai-slide" style="--delay: 1180ms">
          <rect x="284" y="16" width="66" height="90" rx="3" class="ai-stroke" />
          <line x1="294" y1="30" x2="338" y2="30" class="ai-stroke ai-thick" />
          <line x1="294" y1="42" x2="340" y2="42" class="ai-stroke ai-soft" />
          <line x1="294" y1="50" x2="330" y2="50" class="ai-stroke ai-soft" />
          <line x1="294" y1="58" x2="338" y2="58" class="ai-stroke ai-soft" />
          <line x1="294" y1="66" x2="324" y2="66" class="ai-stroke ai-soft" />
          <rect x="294" y="78" width="10" height="10" rx="1" class="ai-fill" />
          <rect x="308" y="78" width="10" height="10" rx="1" class="ai-fill-soft" />
          <rect x="322" y="78" width="10" height="10" rx="1" class="ai-fill-soft" />
        </g>
      </template>

      <template v-else-if="variant === 'text'">
        <g class="ai-pop">
          <rect x="22" y="14" width="150" height="92" rx="3" class="ai-stroke" />
          <line x1="36" y1="30" x2="118" y2="30" class="ai-stroke ai-thick" />
          <line x1="36" y1="44" x2="152" y2="44" class="ai-stroke ai-soft ai-line" style="--delay: 140ms" />
          <line x1="36" y1="54" x2="144" y2="54" class="ai-stroke ai-soft ai-line" style="--delay: 240ms" />
          <line x1="36" y1="64" x2="150" y2="64" class="ai-stroke ai-soft ai-line" style="--delay: 340ms" />
          <line x1="36" y1="74" x2="132" y2="74" class="ai-stroke ai-soft ai-line" style="--delay: 440ms" />
          <line x1="36" y1="84" x2="140" y2="84" class="ai-stroke ai-soft ai-line" style="--delay: 540ms" />
          <rect x="36" y="91" width="34" height="7" rx="2" class="ai-fill-soft ai-pop" style="--delay: 620ms" />
        </g>
        <g class="ai-slide" style="--delay: 760ms">
          <rect x="208" y="18" width="132" height="84" rx="3" class="ai-fill-soft ai-stroke" />
          <line x1="222" y1="34" x2="296" y2="34" class="ai-stroke ai-thick" />
          <line x1="222" y1="48" x2="324" y2="48" class="ai-stroke ai-soft" />
          <line x1="222" y1="58" x2="312" y2="58" class="ai-stroke ai-soft" />
          <line x1="222" y1="68" x2="318" y2="68" class="ai-stroke ai-soft" />
          <rect x="222" y="80" width="52" height="9" rx="2" class="ai-fill" />
        </g>
        <path d="M180 60h18m-7-6 7 6-7 6" class="ai-stroke ai-soft ai-slide" style="--delay: 680ms" />
      </template>

      <template v-else-if="variant === 'vision'">
        <g class="ai-pop">
          <ellipse cx="46" cy="60" rx="31" ry="19" class="ai-stroke" />
          <circle cx="46" cy="60" r="11" class="ai-stroke" />
          <circle cx="46" cy="60" r="4.5" class="ai-fill" />
          <line x1="24" y1="48" x2="68" y2="48" class="ai-stroke ai-soft ai-blink ai-eye" />
          <line x1="31" y1="43" x2="61" y2="43" class="ai-stroke ai-soft" />
          <circle cx="24" cy="60" r="2" class="ai-fill-soft" />
          <circle cx="68" cy="60" r="2" class="ai-fill-soft" />
        </g>
        <g class="ai-pop" style="--delay: 140ms">
          <rect x="104" y="14" width="82" height="92" rx="2" class="ai-stroke" />
          <line x1="114" y1="29" x2="160" y2="29" class="ai-stroke ai-thick" />
          <line x1="114" y1="41" x2="176" y2="41" class="ai-stroke ai-soft" />
          <line x1="114" y1="49" x2="166" y2="49" class="ai-stroke ai-soft" />
          <line x1="114" y1="57" x2="174" y2="57" class="ai-stroke ai-soft" />
          <line x1="114" y1="65" x2="156" y2="65" class="ai-stroke ai-soft" />
          <line x1="114" y1="73" x2="170" y2="73" class="ai-stroke ai-soft" />
          <line x1="114" y1="81" x2="148" y2="81" class="ai-stroke ai-soft" />
          <line x1="114" y1="89" x2="164" y2="89" class="ai-stroke ai-soft" />
        </g>
        <line x1="108" y1="18" x2="182" y2="18" class="ai-scan-line ai-scan-y" style="--delay: 420ms" />
        <path d="M198 60h18m-7-6 7 6-7 6" class="ai-stroke ai-soft" />
        <g class="ai-slide" style="--delay: 720ms">
          <rect x="230" y="14" width="112" height="92" rx="3" class="ai-stroke" />
          <rect x="240" y="24" width="38" height="10" rx="2" class="ai-fill" />
          <line x1="286" y1="29" x2="330" y2="29" class="ai-stroke ai-soft" />
          <rect x="240" y="42" width="34" height="10" rx="2" class="ai-fill-soft" />
          <line x1="282" y1="47" x2="332" y2="47" class="ai-stroke ai-soft" />
          <rect x="240" y="60" width="42" height="10" rx="2" class="ai-fill-soft" />
          <line x1="290" y1="65" x2="326" y2="65" class="ai-stroke ai-soft" />
          <rect x="240" y="78" width="72" height="8" rx="2" class="ai-fill-soft" />
          <rect x="240" y="91" width="54" height="6" rx="2" class="ai-fill-soft" />
        </g>
      </template>

      <template v-else-if="variant === 'media'">
        <g class="ai-pop">
          <rect x="10" y="42" width="58" height="34" rx="4" class="ai-fill-soft ai-stroke" />
          <circle cx="22" cy="52" r="3" class="ai-fill" />
          <line x1="20" y1="65" x2="38" y2="65" class="ai-stroke ai-soft" />
          <line x1="44" y1="53" x2="60" y2="53" class="ai-stroke ai-soft ai-line" />
          <line x1="44" y1="61" x2="56" y2="61" class="ai-stroke ai-soft ai-line" />
        </g>
        <g class="ai-pop" style="--delay: 120ms">
          <rect x="78" y="18" width="78" height="84" rx="3" class="ai-stroke" />
          <rect x="88" y="28" width="58" height="48" rx="2" class="ai-fill-soft" />
          <circle cx="104" cy="42" r="5" class="ai-fill" />
          <path d="m92 68 15-16 12 11 10-8 15 13" class="ai-stroke" />
          <line x1="88" y1="88" x2="126" y2="88" class="ai-stroke ai-soft" />
          <line x1="88" y1="94" x2="112" y2="94" class="ai-stroke ai-soft" />
        </g>
        <g class="ai-pop" style="--delay: 260ms">
          <rect x="164" y="18" width="78" height="84" rx="3" class="ai-stroke" />
          <g class="ai-wave">
            <line x1="176" y1="42" x2="176" y2="64" class="ai-stroke ai-thick ai-grow" style="--delay: 420ms" />
            <line x1="186" y1="32" x2="186" y2="74" class="ai-stroke ai-thick ai-grow" style="--delay: 480ms" />
            <line x1="196" y1="40" x2="196" y2="66" class="ai-stroke ai-thick ai-grow" style="--delay: 540ms" />
            <line x1="206" y1="26" x2="206" y2="80" class="ai-stroke ai-thick ai-grow" style="--delay: 600ms" />
            <line x1="216" y1="36" x2="216" y2="70" class="ai-stroke ai-thick ai-grow" style="--delay: 660ms" />
            <line x1="226" y1="44" x2="226" y2="62" class="ai-stroke ai-thick ai-grow" style="--delay: 720ms" />
          </g>
          <line x1="174" y1="88" x2="208" y2="88" class="ai-stroke ai-soft" />
          <circle cx="222" cy="88" r="2.5" class="ai-fill" />
        </g>
        <g class="ai-pop" style="--delay: 400ms">
          <rect x="250" y="18" width="98" height="84" rx="3" class="ai-stroke" />
          <circle cx="299" cy="52" r="15" class="ai-stroke" />
          <path d="m295 45 10 7-10 7Z" class="ai-fill" />
          <line x1="262" y1="86" x2="336" y2="86" class="ai-stroke ai-soft" />
          <line x1="262" y1="86" x2="302" y2="86" class="ai-stroke ai-thick ai-grow-x" style="--delay: 780ms" />
          <circle cx="302" cy="86" r="3" class="ai-fill ai-pop" style="--delay: 820ms" />
        </g>
      </template>

      <template v-else-if="variant === 'analytics'">
        <g class="ai-pop">
          <rect x="10" y="14" width="72" height="92" rx="3" class="ai-stroke" />
          <line x1="10" y1="30" x2="82" y2="30" class="ai-stroke" />
          <rect x="18" y="22" width="24" height="5" rx="1" class="ai-fill" />
          <line x1="19" y1="42" x2="72" y2="42" class="ai-stroke ai-soft" />
          <line x1="19" y1="52" x2="66" y2="52" class="ai-stroke ai-soft" />
          <line x1="19" y1="62" x2="70" y2="62" class="ai-stroke ai-soft" />
          <line x1="19" y1="72" x2="60" y2="72" class="ai-stroke ai-soft" />
          <line x1="19" y1="82" x2="68" y2="82" class="ai-stroke ai-soft" />
        </g>
        <g class="ai-pop" style="--delay: 120ms">
          <line x1="112" y1="24" x2="112" y2="100" class="ai-stroke" />
          <line x1="112" y1="100" x2="344" y2="100" class="ai-stroke" />
        </g>
        <g class="ai-bars">
          <rect x="128" y="72" width="12" height="28" rx="1" class="ai-fill-soft ai-grow" style="--delay: 260ms" />
          <rect x="148" y="62" width="12" height="38" rx="1" class="ai-fill-soft ai-grow" style="--delay: 320ms" />
          <rect x="168" y="66" width="12" height="34" rx="1" class="ai-fill-soft ai-grow" style="--delay: 380ms" />
          <rect x="188" y="48" width="12" height="52" rx="1" class="ai-fill ai-grow" style="--delay: 440ms" />
          <rect x="208" y="40" width="12" height="60" rx="1" class="ai-fill ai-grow" style="--delay: 500ms" />
        </g>
        <path d="M122 72 142 60 162 65 182 48 204 38 224 32 264 25 310 18 338 13" class="ai-stroke ai-thick ai-slide" style="--delay: 620ms" />
        <g class="ai-pop" style="--delay: 780ms">
          <circle cx="264" cy="25" r="3" class="ai-fill" />
          <circle cx="310" cy="18" r="3" class="ai-fill" />
          <circle cx="338" cy="13" r="3" class="ai-fill" />
          <path d="M264 25 310 18 338 13" class="ai-stroke ai-soft ai-dash" />
        </g>
        <line x1="246" y1="24" x2="246" y2="100" class="ai-stroke ai-soft ai-dash" />
        <g class="ai-pop" style="--delay: 300ms">
          <rect x="260" y="34" width="72" height="50" rx="3" class="ai-fill-soft ai-stroke" />
          <line x1="272" y1="48" x2="320" y2="48" class="ai-stroke ai-soft ai-line" />
          <line x1="272" y1="58" x2="310" y2="58" class="ai-stroke ai-soft ai-line" />
          <line x1="272" y1="68" x2="302" y2="68" class="ai-stroke ai-soft ai-line" />
        </g>
      </template>

      <template v-else>
        <rect x="26" y="18" width="130" height="84" rx="3" class="ai-stroke" />
        <line x1="42" y1="34" x2="112" y2="34" class="ai-stroke ai-thick" />
        <line x1="42" y1="50" x2="140" y2="50" class="ai-stroke ai-soft" />
        <line x1="42" y1="60" x2="122" y2="60" class="ai-stroke ai-soft" />
        <line x1="42" y1="70" x2="132" y2="70" class="ai-stroke ai-soft" />
        <rect x="204" y="32" width="116" height="16" rx="3" class="ai-fill-soft ai-stroke" />
        <rect x="204" y="58" width="90" height="16" rx="3" class="ai-fill-soft ai-stroke" />
      </template>
    </svg>
  </div>
</template>

<style scoped>
.ai-sketch {
  width: 100%;
  max-width: 760px;
  margin-top: 22px;
  overflow: hidden;
  border: 1px solid var(--c-line);
  border-radius: 2px;
  color: var(--c-soft);
  background-color: color-mix(in srgb, var(--c-soft) 4%, transparent);
}
.ai-sketch__svg {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 3 / 1;
  overflow: visible;
}
.ai-sketch__svg *,
.ai-sketch__svg {
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.ai-sketch__svg .ai-stroke { stroke: currentColor; stroke-width: 1.4; }
.ai-sketch__svg .ai-thick { stroke-width: 2.4; }
.ai-sketch__svg .ai-soft { opacity: 0.38; }
.ai-sketch__svg .ai-fill { fill: currentColor; }
.ai-sketch__svg .ai-fill-soft { fill: color-mix(in srgb, currentColor 14%, transparent); }
.ai-sketch__svg .ai-cut { stroke: var(--c-page); }
.ai-sketch__svg .ai-cut-fill { fill: var(--c-page); }
.ai-sketch__svg .ai-dash { stroke-dasharray: 3 4; }
.ai-sketch__svg .ai-scan-line { stroke: currentColor; stroke-width: 1.6; opacity: 0; }
.ai-sketch__svg .ai-zoom { transform-box: fill-box; transform-origin: 78% 82%; }
.ai-sketch__svg .ai-bars,
.ai-sketch__svg .ai-wave { transform-box: fill-box; }
.ai-sketch__svg .ai-anim,
.ai-sketch__svg .ai-pop,
.ai-sketch__svg .ai-slide,
.ai-sketch__svg .ai-grow,
.ai-sketch__svg .ai-line,
.ai-sketch__svg .ai-scan-y,
.ai-sketch__svg .ai-grow-x {
  transform-box: fill-box;
  transform-origin: center;
}
.ai-sketch__svg .ai-grow { transform-origin: center bottom; }
.ai-sketch__svg .ai-grow-x { transform-origin: left center; }
.ai-sketch__svg .ai-eye { transform-box: fill-box; transform-origin: center; }

.ai-sketch.is-playing .ai-pop { animation: ai-pop 420ms cubic-bezier(0.16, 1, 0.3, 1) var(--delay, 0ms) both; }
.ai-sketch.is-playing .ai-slide { animation: ai-slide 460ms cubic-bezier(0.16, 1, 0.3, 1) var(--delay, 0ms) both; }
.ai-sketch.is-playing .ai-line { animation: ai-line 380ms cubic-bezier(0.16, 1, 0.3, 1) var(--delay, 0ms) both; }
.ai-sketch.is-playing .ai-grow { animation: ai-grow 420ms cubic-bezier(0.16, 1, 0.3, 1) var(--delay, 0ms) both; }
.ai-sketch.is-playing .ai-grow-x { animation: ai-grow-x 560ms cubic-bezier(0.16, 1, 0.3, 1) var(--delay, 0ms) both; }
.ai-sketch.is-playing .ai-zoom { animation: ai-zoom 1100ms cubic-bezier(0.16, 1, 0.3, 1) 120ms both; }
.ai-sketch.is-playing .ai-scan-y { animation: ai-scan-y 900ms linear calc(var(--delay, 0ms) + 150ms) both; }
.ai-sketch.is-playing .ai-eye { animation: ai-blink 900ms ease-in-out 250ms both; }

@keyframes ai-pop {
  from { opacity: 0; transform: translateY(5px) scale(0.97); }
  to { opacity: 1; transform: none; }
}
@keyframes ai-slide {
  from { opacity: 0; transform: translateX(14px); }
  to { opacity: 1; transform: none; }
}
@keyframes ai-line {
  from { opacity: 0; transform: scaleX(0.65); }
  to { opacity: 0.38; transform: none; }
}
@keyframes ai-grow {
  from { opacity: 0.2; transform: scaleY(0.08); }
  to { opacity: 1; transform: none; }
}
@keyframes ai-grow-x {
  from { opacity: 0.3; transform: scaleX(0.05); }
  to { opacity: 1; transform: none; }
}
@keyframes ai-zoom {
  0% { transform: scale(1); }
  55% { transform: scale(1.12); }
  100% { transform: scale(1.04); }
}
@keyframes ai-scan-y {
  0% { opacity: 0; transform: translateY(-8px); }
  15%, 80% { opacity: 0.72; }
  100% { opacity: 0; transform: translateY(84px); }
}
@keyframes ai-blink {
  0%, 100% { transform: none; opacity: 0.38; }
  45% { transform: scaleY(0.1); opacity: 0.7; }
}
@media (prefers-reduced-motion: reduce) {
  .ai-sketch.is-playing .ai-pop,
  .ai-sketch.is-playing .ai-slide,
  .ai-sketch.is-playing .ai-line,
  .ai-sketch.is-playing .ai-grow,
  .ai-sketch.is-playing .ai-grow-x,
  .ai-sketch.is-playing .ai-zoom,
  .ai-sketch.is-playing .ai-scan-y,
  .ai-sketch.is-playing .ai-eye {
    animation: none;
  }
}
</style>
