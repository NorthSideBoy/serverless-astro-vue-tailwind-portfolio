<script setup lang="ts">
defineProps<{ variant: string }>()
</script>

<template>
  <div class="ai-sketch dot-surface" aria-hidden="true" data-ai-sketch :data-ai-sketch-variant="variant">
    <span class="ai-sketch__corner ai-sketch__corner--tl" />
    <span class="ai-sketch__corner ai-sketch__corner--tr" />
    <span class="ai-sketch__corner ai-sketch__corner--bl" />
    <span class="ai-sketch__corner ai-sketch__corner--br" />
    <svg class="ai-sketch__svg" viewBox="0 0 360 120" focusable="false">
      <template v-if="variant === 'agents'">
        <g class="ai-zoom">
          <rect x="16" y="16" width="190" height="88" class="ai-stroke" />
          <line x1="16" y1="32" x2="206" y2="32" class="ai-stroke" />
          <rect x="26" y="42" width="36" height="52" class="ai-fill-soft ai-stroke" />
          <line x1="32" y1="50" x2="54" y2="50" class="ai-stroke ai-thick" />
          <line x1="32" y1="58" x2="48" y2="58" class="ai-stroke ai-soft" />
          <line x1="32" y1="66" x2="52" y2="66" class="ai-stroke ai-soft" />
          <line x1="76" y1="46" x2="176" y2="46" class="ai-stroke ai-thick ai-live ai-live-pulse" style="--live-delay: 2450ms" />
          <line x1="76" y1="58" x2="194" y2="58" class="ai-stroke ai-soft" />
          <line x1="76" y1="66" x2="186" y2="66" class="ai-stroke ai-soft" />
          <rect x="76" y="78" width="50" height="16" class="ai-fill-soft ai-stroke ai-live ai-live-chip" style="--live-delay: 2230ms" />
          <rect x="134" y="78" width="58" height="16" class="ai-fill-soft ai-stroke ai-live ai-live-idle" style="--live-delay: 1400ms" />
        </g>
        <g class="ai-chat ai-slide" style="--delay: 780ms">
          <rect x="242" y="12" width="104" height="96" class="ai-stroke" />
          <line x1="242" y1="28" x2="346" y2="28" class="ai-stroke" />
          <circle cx="254" cy="20" r="3" class="ai-fill ai-live ai-live-pulse" style="--live-delay: 0ms" />
          <line x1="262" y1="20" x2="300" y2="20" class="ai-stroke ai-soft" />
          <g class="ai-pop" style="--delay: 1020ms">
            <g class="ai-live ai-live-message" style="--live-delay: 550ms">
              <rect x="250" y="38" width="62" height="15" class="ai-fill-soft ai-stroke" />
              <line x1="256" y1="43" x2="292" y2="43" class="ai-stroke ai-soft" />
              <line x1="256" y1="48" x2="280" y2="48" class="ai-stroke ai-soft" />
            </g>
          </g>
          <g class="ai-pop" style="--delay: 1180ms">
            <rect x="274" y="59" width="62" height="15" class="ai-fill-soft ai-stroke ai-live ai-live-chip" style="--live-delay: 3100ms" />
            <line x1="280" y1="64" x2="316" y2="64" class="ai-stroke ai-live ai-live-reveal" style="--live-delay: 3100ms" />
            <line x1="280" y1="69" x2="304" y2="69" class="ai-stroke ai-soft ai-live ai-live-reveal" style="--live-delay: 3550ms" />
          </g>
          <g class="ai-pop" style="--delay: 1340ms">
            <rect x="250" y="80" width="76" height="16" class="ai-stroke" />
            <line x1="257" y1="88" x2="285" y2="88" class="ai-stroke ai-soft ai-live ai-live-reveal" style="--live-delay: 5450ms" />
            <circle cx="317" cy="88" r="3" class="ai-fill ai-live ai-live-beat" style="--live-delay: 280ms" />
          </g>
        </g>
        <g class="ai-pop" style="--delay: 820ms">
          <line x1="235" y1="88" x2="250" y2="88" class="ai-stroke ai-live ai-live-trace" style="--live-delay: 860ms" />
          <path d="M215 83H203V72H98V78" class="ai-stroke ai-live ai-live-trace" style="--live-delay: 1430ms" />
          <path d="M215 93H203V100H163V94" class="ai-stroke ai-soft ai-dash" />
          <circle cx="98" cy="78" r="1.5" class="ai-fill ai-live ai-live-beat" style="--live-delay: 2230ms" />
          <circle cx="163" cy="94" r="1.5" class="ai-fill-soft ai-stroke" />
          <rect x="215" y="78" width="20" height="20" class="ai-fill-soft ai-stroke ai-live ai-live-chip" style="--live-delay: 1000ms" />
          <path d="M230 88H225" class="ai-stroke" />
          <path d="M225 88L220 83H215" class="ai-stroke ai-live ai-live-trace" style="--live-delay: 1000ms" />
          <path d="M225 88L220 93H215" class="ai-stroke ai-soft ai-dash" />
          <circle cx="232" cy="88" r="1.4" class="ai-fill ai-live ai-live-beat" style="--live-delay: 1040ms" />
          <circle cx="225" cy="88" r="1.4" class="ai-fill" />
          <circle cx="220" cy="83" r="1.1" class="ai-fill" />
          <circle cx="220" cy="93" r="1.1" class="ai-fill-soft ai-stroke" />
          <circle cx="250" cy="88" r="1.6" class="ai-fill ai-live ai-live-route" />
        </g>
      </template>

      <template v-else-if="variant === 'rag'">
        <g class="ai-pop">
          <rect x="10" y="20" width="86" height="80" class="ai-stroke" />
          <line x1="20" y1="32" x2="66" y2="32" class="ai-stroke ai-thick ai-live ai-live-pulse" style="--live-delay: 100ms" />
          <line x1="20" y1="43" x2="84" y2="43" class="ai-stroke ai-soft" />
          <line x1="20" y1="51" x2="74" y2="51" class="ai-stroke ai-soft" />
          <line x1="20" y1="59" x2="80" y2="59" class="ai-stroke ai-soft" />
          <line x1="20" y1="67" x2="62" y2="67" class="ai-stroke ai-soft" />
          <rect x="20" y="78" width="28" height="11" class="ai-fill-soft ai-stroke" />
          <rect x="52" y="78" width="24" height="11" class="ai-fill-soft ai-stroke" />
        </g>
        <g class="ai-pop" style="--delay: 260ms; --live-delay: 380ms">
          <rect x="108" y="22" width="42" height="14" class="ai-fill-soft ai-stroke ai-live ai-live-chip" />
          <line x1="115" y1="29" x2="142" y2="29" class="ai-stroke ai-soft" />
        </g>
        <g class="ai-pop" style="--delay: 420ms; --live-delay: 850ms">
          <rect x="114" y="46" width="46" height="14" class="ai-fill-soft ai-stroke ai-live ai-live-chip" />
          <line x1="121" y1="53" x2="152" y2="53" class="ai-stroke ai-soft" />
        </g>
        <g class="ai-pop" style="--delay: 580ms; --live-delay: 1290ms">
          <rect x="106" y="70" width="48" height="14" class="ai-fill-soft ai-stroke ai-live ai-live-chip" />
          <line x1="113" y1="77" x2="146" y2="77" class="ai-stroke ai-soft" />
        </g>
        <g class="ai-pop" style="--delay: 700ms">
          <rect x="178" y="16" width="92" height="90" class="ai-fill-soft ai-stroke" />
          <rect x="188" y="26" width="74" height="70" class="ai-stroke" />
          <line x1="198" y1="38" x2="250" y2="38" class="ai-stroke ai-thick ai-live ai-live-pulse" style="--live-delay: 1400ms" />
          <line x1="198" y1="49" x2="244" y2="49" class="ai-stroke ai-soft" />
          <line x1="198" y1="57" x2="250" y2="57" class="ai-stroke ai-soft" />
          <line x1="198" y1="65" x2="236" y2="65" class="ai-stroke ai-soft" />
          <line x1="198" y1="73" x2="248" y2="73" class="ai-stroke ai-soft" />
          <rect x="198" y="82" width="44" height="7" class="ai-fill ai-live ai-live-beat" style="--live-delay: 3200ms" />
        </g>
        <line x1="180" y1="26" x2="274" y2="26" class="ai-loop-scan ai-live ai-live-sweep" style="--scan-travel: 66px; --live-delay: 1670ms" />
        <line x1="180" y1="26" x2="274" y2="26" class="ai-scan-line ai-scan-y" style="--delay: 920ms" />
        <g class="ai-slide" style="--delay: 1180ms">
          <rect x="284" y="16" width="66" height="90" class="ai-stroke" />
          <line x1="294" y1="30" x2="338" y2="30" class="ai-stroke ai-thick ai-live ai-live-pulse" style="--live-delay: 3490ms" />
          <line x1="294" y1="42" x2="340" y2="42" class="ai-stroke ai-soft ai-live ai-live-reveal" style="--live-delay: 3680ms" />
          <line x1="294" y1="50" x2="330" y2="50" class="ai-stroke ai-soft ai-live ai-live-reveal" style="--live-delay: 3940ms" />
          <line x1="294" y1="58" x2="338" y2="58" class="ai-stroke ai-soft ai-live ai-live-reveal" style="--live-delay: 4180ms" />
          <line x1="294" y1="66" x2="324" y2="66" class="ai-stroke ai-soft ai-live ai-live-reveal" style="--live-delay: 4520ms" />
          <rect x="294" y="78" width="10" height="10" class="ai-fill ai-live ai-live-beat" style="--live-delay: 5340ms" />
          <rect x="308" y="78" width="10" height="10" class="ai-fill-soft ai-stroke ai-live ai-live-beat" style="--live-delay: 5520ms" />
          <rect x="322" y="78" width="10" height="10" class="ai-fill-soft ai-stroke ai-live ai-live-beat" style="--live-delay: 5700ms" />
        </g>
      </template>

      <template v-else-if="variant === 'text'">
        <g class="ai-pop">
          <rect x="22" y="14" width="150" height="92" class="ai-stroke" />
          <line x1="36" y1="30" x2="118" y2="30" class="ai-stroke ai-thick ai-live ai-live-pulse" style="--live-delay: 100ms" />
          <g v-for="(end, index) in [152, 144, 150, 132, 140]" :key="end" class="ai-line" :style="{ '--delay': `${140 + index * 100}ms` }">
            <line x1="36" :y1="44 + index * 10" :x2="end" :y2="44 + index * 10" class="ai-stroke ai-soft ai-live ai-live-read" :style="{ '--live-delay': `${280 + index * 320}ms` }" />
          </g>
          <rect x="36" y="91" width="34" height="7" class="ai-fill-soft ai-pop" style="--delay: 620ms" />
        </g>
        <g class="ai-slide" style="--delay: 760ms">
          <rect x="208" y="18" width="132" height="84" class="ai-fill-soft ai-stroke" />
          <line x1="222" y1="34" x2="296" y2="34" class="ai-stroke ai-thick ai-live ai-live-pulse" style="--live-delay: 2320ms" />
          <line x1="222" y1="48" x2="324" y2="48" class="ai-stroke ai-soft ai-live ai-live-reveal" style="--live-delay: 2490ms" />
          <line x1="222" y1="58" x2="312" y2="58" class="ai-stroke ai-soft ai-live ai-live-reveal" style="--live-delay: 3270ms" />
          <line x1="222" y1="68" x2="318" y2="68" class="ai-stroke ai-soft ai-live ai-live-reveal" style="--live-delay: 3900ms" />
          <rect x="222" y="80" width="52" height="9" class="ai-fill ai-live ai-live-pulse" style="--live-delay: 4850ms" />
        </g>
        <g class="ai-live ai-live-nudge" style="--live-delay: 1900ms">
          <path d="M180 60h18m-7-6 7 6-7 6" class="ai-stroke ai-soft ai-slide" style="--delay: 680ms" />
        </g>
      </template>

      <template v-else-if="variant === 'vision'">
        <g class="ai-pop">
          <path d="M14 60 C23 48 34 42 46 42 C58 42 69 48 78 60 C69 72 58 78 46 78 C34 78 23 72 14 60 Z" class="ai-stroke" />
          <g class="ai-live ai-live-gaze" style="--live-delay: 350ms">
            <circle cx="46" cy="60" r="10.5" class="ai-stroke" />
            <circle cx="46" cy="60" r="4.2" class="ai-fill" />
          </g>
          <line x1="31" y1="38" x2="61" y2="38" class="ai-stroke ai-soft" />
        </g>
        <g class="ai-pop" style="--delay: 140ms">
          <rect x="104" y="14" width="82" height="92" class="ai-stroke" />
          <line x1="114" y1="29" x2="160" y2="29" class="ai-stroke ai-thick ai-live ai-live-pulse" style="--live-delay: 250ms" />
          <line x1="114" y1="41" x2="176" y2="41" class="ai-stroke ai-soft ai-live ai-live-read" style="--live-delay: 580ms" />
          <line x1="114" y1="49" x2="166" y2="49" class="ai-stroke ai-soft" />
          <line x1="114" y1="57" x2="174" y2="57" class="ai-stroke ai-soft ai-live ai-live-read" style="--live-delay: 1370ms" />
          <line x1="114" y1="65" x2="156" y2="65" class="ai-stroke ai-soft" />
          <line x1="114" y1="73" x2="170" y2="73" class="ai-stroke ai-soft ai-live ai-live-read" style="--live-delay: 2170ms" />
          <line x1="114" y1="81" x2="148" y2="81" class="ai-stroke ai-soft" />
          <line x1="114" y1="89" x2="164" y2="89" class="ai-stroke ai-soft" />
        </g>
        <line x1="108" y1="18" x2="182" y2="18" class="ai-scan-line ai-scan-y" style="--delay: 420ms" />
        <g class="ai-lens ai-live ai-live-lens" style="--live-delay: 350ms">
          <circle cx="114" cy="44" r="7" class="ai-fill-soft ai-lens__ring" />
          <line x1="119" y1="49" x2="124" y2="54" class="ai-lens__handle" />
        </g>
        <path d="M198 60h18m-7-6 7 6-7 6" class="ai-stroke ai-soft ai-live ai-live-nudge" style="--live-delay: 3180ms" />
        <g class="ai-slide" style="--delay: 720ms">
          <rect x="230" y="14" width="112" height="92" class="ai-stroke" />
          <g class="ai-live ai-live-message" style="--live-delay: 3670ms">
            <rect x="240" y="24" width="38" height="10" class="ai-fill" />
            <line x1="286" y1="29" x2="330" y2="29" class="ai-stroke ai-soft" />
          </g>
          <g class="ai-live ai-live-message" style="--live-delay: 4100ms">
            <rect x="240" y="42" width="34" height="10" class="ai-fill-soft ai-stroke" />
            <line x1="282" y1="47" x2="332" y2="47" class="ai-stroke ai-soft" />
          </g>
          <g class="ai-live ai-live-message" style="--live-delay: 4630ms">
            <rect x="240" y="60" width="42" height="10" class="ai-fill-soft ai-stroke" />
            <line x1="290" y1="65" x2="326" y2="65" class="ai-stroke ai-soft" />
          </g>
          <rect x="240" y="78" width="72" height="8" class="ai-fill-soft ai-stroke" />
          <rect x="240" y="91" width="54" height="6" class="ai-fill-soft ai-stroke" />
        </g>
      </template>

      <template v-else-if="variant === 'media'">
        <g class="ai-pop">
          <rect x="10" y="42" width="58" height="34" class="ai-fill-soft ai-stroke" />
          <circle cx="22" cy="52" r="3" class="ai-fill ai-live ai-live-beat" style="--live-delay: 100ms" />
          <line x1="20" y1="65" x2="38" y2="65" class="ai-stroke ai-soft" />
          <line x1="44" y1="53" x2="60" y2="53" class="ai-stroke ai-soft ai-line" style="--delay: 160ms" />
          <line x1="44" y1="61" x2="56" y2="61" class="ai-stroke ai-soft ai-line" style="--delay: 260ms" />
        </g>
        <g class="ai-pop" style="--delay: 120ms">
          <rect x="78" y="18" width="78" height="84" class="ai-stroke" />
          <rect x="88" y="28" width="58" height="48" class="ai-fill-soft ai-stroke" />
          <circle cx="104" cy="42" r="5" class="ai-fill ai-live ai-live-pulse" style="--live-delay: 500ms" />
          <path d="m92 68 15-16 12 11 10-8 15 13" class="ai-stroke ai-live ai-live-draw" style="--live-delay: 390ms" />
          <line x1="88" y1="88" x2="126" y2="88" class="ai-stroke ai-soft ai-live ai-live-reveal" style="--live-delay: 1430ms" />
          <line x1="88" y1="94" x2="112" y2="94" class="ai-stroke ai-soft ai-live ai-live-reveal" style="--live-delay: 1780ms" />
        </g>
        <g class="ai-pop" style="--delay: 260ms">
          <rect x="164" y="18" width="78" height="84" class="ai-stroke" />
          <g class="ai-wave">
            <g class="ai-grow" style="--delay: 420ms">
              <line x1="176" y1="42" x2="176" y2="64" class="ai-stroke ai-thick ai-live ai-live-wave" style="--live-delay: 0ms" />
            </g>
            <g class="ai-grow" style="--delay: 480ms">
              <line x1="186" y1="32" x2="186" y2="74" class="ai-stroke ai-thick ai-live ai-live-wave" style="--live-delay: 90ms" />
            </g>
            <g class="ai-grow" style="--delay: 540ms">
              <line x1="196" y1="40" x2="196" y2="66" class="ai-stroke ai-thick ai-live ai-live-wave" style="--live-delay: 180ms" />
            </g>
            <g class="ai-grow" style="--delay: 600ms">
              <line x1="206" y1="26" x2="206" y2="80" class="ai-stroke ai-thick ai-live ai-live-wave" style="--live-delay: 270ms" />
            </g>
            <g class="ai-grow" style="--delay: 660ms">
              <line x1="216" y1="36" x2="216" y2="70" class="ai-stroke ai-thick ai-live ai-live-wave" style="--live-delay: 360ms" />
            </g>
            <g class="ai-grow" style="--delay: 720ms">
              <line x1="226" y1="44" x2="226" y2="62" class="ai-stroke ai-thick ai-live ai-live-wave" style="--live-delay: 450ms" />
            </g>
          </g>
          <line x1="174" y1="88" x2="208" y2="88" class="ai-stroke ai-soft" />
          <circle cx="222" cy="88" r="2.5" class="ai-fill ai-live ai-live-beat" style="--live-delay: 500ms" />
        </g>
        <g class="ai-pop" style="--delay: 400ms">
          <rect x="250" y="18" width="98" height="84" class="ai-stroke" />
          <circle cx="299" cy="52" r="15" class="ai-stroke" />
          <path d="m295 45 10 7-10 7Z" class="ai-fill" />
          <line x1="262" y1="86" x2="336" y2="86" class="ai-stroke ai-soft" />
          <g class="ai-pop" style="--delay: 780ms">
            <line x1="262" y1="86" x2="302" y2="86" class="ai-stroke ai-thick ai-live ai-live-progress" />
            <circle cx="302" cy="86" r="3" class="ai-fill ai-live ai-live-playhead" />
          </g>
        </g>
      </template>

      <template v-else-if="variant === 'analytics'">
        <g class="ai-pop">
          <rect x="10" y="14" width="72" height="92" class="ai-stroke" />
          <line x1="10" y1="30" x2="82" y2="30" class="ai-stroke" />
          <rect x="18" y="22" width="24" height="5" class="ai-fill ai-live ai-live-pulse" style="--live-delay: 100ms" />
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
          <g class="ai-grow" style="--delay: 260ms">
            <rect x="128" y="72" width="12" height="28" class="ai-fill-soft ai-stroke ai-live ai-live-bar" style="--live-delay: 0ms" />
          </g>
          <g class="ai-grow" style="--delay: 320ms">
            <rect x="148" y="62" width="12" height="38" class="ai-fill-soft ai-stroke ai-live ai-live-bar" style="--live-delay: 120ms" />
          </g>
          <g class="ai-grow" style="--delay: 380ms">
            <rect x="168" y="66" width="12" height="34" class="ai-fill-soft ai-stroke ai-live ai-live-bar" style="--live-delay: 240ms" />
          </g>
          <g class="ai-grow" style="--delay: 440ms">
            <rect x="188" y="48" width="12" height="52" class="ai-fill ai-live ai-live-bar" style="--live-delay: 360ms" />
          </g>
          <g class="ai-grow" style="--delay: 500ms">
            <rect x="208" y="40" width="12" height="60" class="ai-fill ai-live ai-live-bar" style="--live-delay: 480ms" />
          </g>
        </g>
        <g class="ai-draw" style="--delay: 620ms">
          <g class="ai-live ai-live-trend" style="--live-delay: 1170ms">
            <path d="M122 72 142 60 162 65 182 48 204 38 224 32 264 25 310 18 338 13" class="ai-stroke ai-thick" />
            <path d="M264 25 310 18 338 13" class="ai-stroke ai-soft ai-dash" />
            <circle cx="264" cy="25" r="3" class="ai-fill ai-live ai-live-beat" style="--live-delay: 2860ms" />
            <circle cx="310" cy="18" r="3" class="ai-fill ai-live ai-live-beat" style="--live-delay: 3460ms" />
            <circle cx="338" cy="13" r="3" class="ai-fill ai-live ai-live-beat" style="--live-delay: 3890ms" />
          </g>
        </g>
        <line x1="246" y1="24" x2="246" y2="100" class="ai-stroke ai-soft ai-dash ai-live ai-live-dash" />
        <g class="ai-pop" style="--delay: 1270ms">
          <rect x="260" y="34" width="72" height="50" class="ai-fill-soft ai-stroke" />
          <line x1="272" y1="48" x2="320" y2="48" class="ai-stroke ai-soft ai-live ai-live-reveal" style="--live-delay: 4180ms" />
          <line x1="272" y1="58" x2="310" y2="58" class="ai-stroke ai-soft ai-live ai-live-reveal" style="--live-delay: 4550ms" />
          <line x1="272" y1="68" x2="302" y2="68" class="ai-stroke ai-soft ai-live ai-live-reveal" style="--live-delay: 4900ms" />
        </g>
      </template>

      <template v-else>
        <rect x="26" y="18" width="130" height="84" class="ai-stroke" />
        <line x1="42" y1="34" x2="112" y2="34" class="ai-stroke ai-thick" />
        <line x1="42" y1="50" x2="140" y2="50" class="ai-stroke ai-soft" />
        <line x1="42" y1="60" x2="122" y2="60" class="ai-stroke ai-soft" />
        <line x1="42" y1="70" x2="132" y2="70" class="ai-stroke ai-soft" />
        <rect x="204" y="32" width="116" height="16" class="ai-fill-soft ai-stroke" />
        <rect x="204" y="58" width="90" height="16" class="ai-fill-soft ai-stroke" />
      </template>
    </svg>
  </div>
</template>

<style scoped>
.ai-sketch {
  --ai-line: color-mix(in srgb, var(--c-soft) 34%, var(--c-line-strong));
  --ai-wash: color-mix(in srgb, var(--c-cyan) 7%, transparent);
  --loop: 6.4s;
  --intro: 1400ms;
  --arrive: cubic-bezier(0.16, 1, 0.3, 1);
  position: relative;
  width: 100%;
  max-width: 760px;
  margin-top: 22px;
  overflow: hidden;
  border: 1px solid var(--c-line);
  border-radius: 0;
  color: var(--ai-line);
  background-color: var(--c-page);
}
.ai-sketch[data-ai-sketch-variant='agents'] { --loop: 6.6s; --intro: 1780ms; }
.ai-sketch[data-ai-sketch-variant='rag'] { --loop: 6.8s; --intro: 1980ms; }
.ai-sketch[data-ai-sketch-variant='text'] { --loop: 6.2s; }
.ai-sketch[data-ai-sketch-variant='vision'] { --loop: 6.6s; --intro: 1500ms; }
.ai-sketch[data-ai-sketch-variant='media'] { --loop: 6.8s; }
.ai-sketch[data-ai-sketch-variant='analytics'] { --loop: 6.8s; --intro: 1700ms; }
.ai-sketch.is-settled { --intro: 0ms; }

.ai-sketch__corner {
  position: absolute;
  z-index: 1;
  width: 14px;
  height: 14px;
  border: 0 solid var(--c-line-strong);
  pointer-events: none;
}
.ai-sketch__corner--tl { top: -1px; left: -1px; border-top-width: 1px; border-left-width: 1px; }
.ai-sketch__corner--tr { top: -1px; right: -1px; border-top-width: 1px; border-right-width: 1px; }
.ai-sketch__corner--bl { bottom: -1px; left: -1px; border-bottom-width: 1px; border-left-width: 1px; }
.ai-sketch__corner--br { right: -1px; bottom: -1px; border-right-width: 1px; border-bottom-width: 1px; }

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
  stroke-linecap: butt;
  stroke-linejoin: miter;
  vector-effect: non-scaling-stroke;
}
.ai-sketch__svg .ai-stroke { stroke: currentColor; stroke-width: 1px; }
.ai-sketch__svg .ai-thick { stroke: var(--c-soft); stroke-width: 1.25px; }
.ai-sketch__svg .ai-soft { opacity: 0.55; }
.ai-sketch__svg .ai-fill { fill: var(--c-cyan); }
.ai-sketch__svg .ai-fill-soft { fill: var(--ai-wash); }
.ai-sketch__svg .ai-dash { stroke-dasharray: 3 4; }
.ai-sketch__svg .ai-scan-line { stroke: var(--c-cyan); stroke-width: 1px; opacity: 0; }
.ai-sketch__svg .ai-loop-scan { stroke: var(--c-cyan); stroke-width: 1px; opacity: 0; }
.ai-sketch__svg .ai-lens,
.ai-sketch__svg .ai-live-route { opacity: 0; }
.ai-sketch__svg .ai-lens__ring,
.ai-sketch__svg .ai-lens__handle { stroke: var(--c-cyan); stroke-width: 1px; }
.ai-sketch__svg .ai-zoom { transform-box: fill-box; transform-origin: 78% 82%; }
.ai-sketch__svg .ai-draw,
.ai-sketch__svg .ai-live-draw,
.ai-sketch__svg .ai-live-trend,
.ai-sketch__svg .ai-pop,
.ai-sketch__svg .ai-slide,
.ai-sketch__svg .ai-grow,
.ai-sketch__svg .ai-line,
.ai-sketch__svg .ai-scan-y {
  transform-box: fill-box;
  transform-origin: center;
}
.ai-sketch__svg .ai-grow { transform-origin: center bottom; }
.ai-sketch__svg .ai-wave .ai-grow { transform-origin: center; }
.ai-sketch__svg .ai-line { transform-origin: left center; }

.ai-sketch__svg .ai-live-beat,
.ai-sketch__svg .ai-live-bar,
.ai-sketch__svg .ai-live-wave,
.ai-sketch__svg .ai-live-nudge {
  transform-box: fill-box;
  transform-origin: center;
}
.ai-sketch__svg .ai-live-bar { transform-origin: center bottom; }
.ai-sketch__svg .ai-live-progress,
.ai-sketch__svg .ai-live-reveal { transform-box: fill-box; transform-origin: left center; }

.ai-sketch.is-playing:not(.is-settled) .ai-pop { animation: ai-pop 420ms var(--arrive) var(--delay, 0ms) backwards; }
.ai-sketch.is-playing:not(.is-settled) .ai-slide { animation: ai-slide 460ms var(--arrive) var(--delay, 0ms) backwards; }
.ai-sketch.is-playing:not(.is-settled) .ai-line { animation: ai-line 380ms var(--arrive) var(--delay) backwards; }
.ai-sketch.is-playing:not(.is-settled) .ai-grow { animation: ai-grow 420ms var(--arrive) var(--delay) backwards; }
.ai-sketch.is-playing:not(.is-settled) .ai-draw { animation: ai-draw 720ms linear var(--delay) backwards; }
.ai-sketch.is-playing:not(.is-settled) .ai-zoom { animation: ai-zoom 1100ms var(--arrive) 120ms backwards; }
.ai-sketch.is-playing:not(.is-settled) .ai-scan-y { animation: ai-scan-y 900ms linear calc(var(--delay) + 150ms) backwards; }

/* Delays are relative to the end of each sketch's entrance. Keep the same
   animation instances mounted while paused, including during these delays. */
.ai-sketch.is-playing .ai-live {
  animation-duration: var(--loop);
  animation-timing-function: ease-in-out;
  animation-iteration-count: infinite;
  animation-delay: calc(var(--intro) + var(--live-delay, 0ms));
}
.ai-sketch.is-playing .ai-live-pulse { animation-name: ai-live-pulse; }
.ai-sketch.is-playing .ai-live-idle { animation-name: ai-live-idle; }
.ai-sketch.is-playing .ai-live-beat { animation-name: ai-live-beat; }
.ai-sketch.is-playing .ai-live-trace { animation-name: ai-live-trace; }
.ai-sketch.is-playing .ai-live-route { animation-name: ai-live-route; animation-timing-function: linear; }
.ai-sketch.is-playing .ai-live-chip { animation-name: ai-live-chip; }
.ai-sketch.is-playing .ai-live-message { animation-name: ai-live-message; }
.ai-sketch.is-playing .ai-live-read { animation-name: ai-live-read; }
.ai-sketch.is-playing .ai-live-reveal { animation-name: ai-live-reveal; }
.ai-sketch.is-playing .ai-live-bar { animation-name: ai-live-bar; }
.ai-sketch.is-playing .ai-live-wave { animation-name: ai-live-wave; }
.ai-sketch.is-playing .ai-live-progress,
.ai-sketch.is-playing .ai-live-playhead { animation-name: ai-live-track; animation-timing-function: linear; }
.ai-sketch.is-playing .ai-live-draw { animation-name: ai-live-draw; }
.ai-sketch.is-playing .ai-live-trend { animation-name: ai-live-trend; animation-timing-function: linear; }
.ai-sketch.is-playing .ai-live-gaze { animation-name: ai-live-gaze; }
.ai-sketch.is-playing .ai-live-nudge { animation-name: ai-live-nudge; }
.ai-sketch.is-playing .ai-live-lens { animation-name: ai-live-lens; animation-timing-function: linear; }
.ai-sketch.is-playing .ai-live-sweep { animation-name: ai-live-sweep; animation-timing-function: linear; }
.ai-sketch.is-playing .ai-live-dash { animation-name: ai-live-dash; animation-timing-function: linear; }
.ai-sketch.is-playing:not(.is-live) .ai-sketch__svg * { animation-play-state: paused; }

@keyframes ai-pop {
  from { opacity: 0; transform: translateY(5px) scale(0.97); }
  to { opacity: 1; transform: none; }
}
@keyframes ai-slide {
  from { opacity: 0; transform: translateX(14px); }
  to { opacity: 1; transform: none; }
}
@keyframes ai-line {
  from { opacity: 0; transform: scaleX(0.12); }
}
@keyframes ai-grow {
  from { opacity: 0.2; transform: scaleY(0.08); }
  to { opacity: 1; transform: none; }
}
@keyframes ai-draw {
  from { clip-path: inset(-3px 100% -3px -3px) fill-box; }
  to { clip-path: inset(-3px) fill-box; }
}
@keyframes ai-zoom {
  0% { transform: scale(1); }
  45% { transform: scale(1.065); }
  100% { transform: scale(1); }
}
@keyframes ai-scan-y {
  0% { opacity: 0; transform: translateY(-8px); }
  15%, 80% { opacity: 0.72; }
  100% { opacity: 0; transform: translateY(84px); }
}

@keyframes ai-live-pulse {
  0%, 12%, 100% { opacity: 1; }
  4% { opacity: 0.42; }
}
@keyframes ai-live-idle {
  0%, 100% { opacity: 1; }
  8%, 22% { opacity: 0.45; }
  34% { opacity: 1; }
}
@keyframes ai-live-beat {
  0%, 10%, 100% { transform: scale(1); }
  3% { transform: scale(1.24); }
}
@keyframes ai-live-trace {
  0%, 24%, 100% { stroke: var(--ai-line); }
  3%, 12% { stroke: var(--c-cyan); }
}
/* Follow the solid branch of the agent connector in SVG coordinates. */
@keyframes ai-live-route {
  0%, 12% { transform: translate(0, 0); opacity: 0; }
  14% { opacity: 1; }
  19% { transform: translate(-25px, 0); }
  21% { transform: translate(-30px, -5px); }
  24% { transform: translate(-47px, -5px); }
  26% { transform: translate(-47px, -16px); }
  35% { transform: translate(-152px, -16px); }
  36% { transform: translate(-152px, -10px); opacity: 1; }
  38%, 100% { transform: translate(-152px, -10px); opacity: 0; }
}
@keyframes ai-live-chip {
  0%, 26%, 100% {
    fill: var(--ai-wash);
    stroke: currentColor;
  }
  4%, 13% {
    fill: color-mix(in srgb, var(--c-cyan) 22%, transparent);
    stroke: var(--c-cyan);
  }
}
@keyframes ai-live-message {
  0%, 11%, 100% { opacity: 1; transform: none; }
  3% { opacity: 0.25; transform: translateY(2px); }
}
@keyframes ai-live-read {
  0%, 14%, 100% { opacity: 0.55; stroke: currentColor; }
  4%, 7% { opacity: 1; stroke: var(--c-cyan); }
}
@keyframes ai-live-reveal {
  0%, 14%, 100% { transform: scaleX(1); }
  0%, 5%, 100% { stroke-opacity: 1; }
  1.5% { transform: scaleX(1); stroke-opacity: 0; }
  2% { transform: scaleX(0.04); stroke-opacity: 0; }
  7%, 8% { transform: scaleX(0.64); }
}
.ai-bars > :nth-child(1) { --sample: 0.72; }
.ai-bars > :nth-child(2) { --sample: 1.12; }
.ai-bars > :nth-child(3) { --sample: 0.81; }
.ai-bars > :nth-child(4) { --sample: 0.91; }
.ai-bars > :nth-child(5) { --sample: 0.76; }
@keyframes ai-live-bar {
  0%, 20%, 100% { transform: scaleY(1); }
  8%, 11% { transform: scaleY(var(--sample)); }
}
/* The trace reaches each forecast point just as its marker responds. */
@keyframes ai-live-trend {
  0%, 40%, 100% { clip-path: inset(-3px) fill-box; }
  3% { clip-path: inset(-3px) fill-box; opacity: 0; }
  4% { clip-path: inset(-3px 100% -3px -3px) fill-box; opacity: 0; }
  6% { clip-path: inset(-3px 100% -3px -3px) fill-box; opacity: 1; }
  25% { clip-path: inset(-3px 34% -3px -3px) fill-box; }
  34% { clip-path: inset(-3px 13% -3px -3px) fill-box; }
}
@keyframes ai-live-draw {
  0%, 20%, 100% { clip-path: inset(-3px) fill-box; }
  3% { clip-path: inset(-3px) fill-box; opacity: 0; }
  4% { clip-path: inset(-3px 100% -3px -3px) fill-box; opacity: 0; }
  6% { opacity: 1; }
}
.ai-wave > :nth-child(1) { --loop: 1.64s; --low: 0.54; --high: 1.32; }
.ai-wave > :nth-child(2) { --loop: 2.03s; --low: 0.34; --high: 1.21; }
.ai-wave > :nth-child(3) { --loop: 1.31s; --low: 0.61; --high: 1.54; }
.ai-wave > :nth-child(4) { --loop: 2.36s; --low: 0.42; --high: 1.06; }
.ai-wave > :nth-child(5) { --loop: 1.85s; --low: 0.38; --high: 1.28; }
.ai-wave > :nth-child(6) { --loop: 1.52s; --low: 0.62; --high: 1.43; }
@keyframes ai-live-wave {
  0%, 100% { transform: scaleY(1); }
  18%, 74% { transform: scaleY(var(--low)); }
  33% { transform: scaleY(var(--high)); }
  48% { transform: scaleY(0.79); }
  57% { transform: scaleY(1.03); }
}
/* Both marks start 40 units along a 74-unit track. Reset while invisible. */
.ai-live-progress { --start: scaleX(0); --end: scaleX(1.85); }
.ai-live-playhead { --start: translateX(-40px); --end: translateX(34px); }
@keyframes ai-live-track {
  0%, 100% { transform: none; opacity: 1; }
  39%, 44% { transform: var(--end); opacity: 1; }
  48% { transform: var(--end); opacity: 0; }
  50% { transform: var(--start); opacity: 0; }
  54% { transform: var(--start); opacity: 1; }
}
@keyframes ai-live-sweep {
  0% { opacity: 0; transform: translateY(0); }
  6% { opacity: 0.9; }
  26% { opacity: 0.9; transform: translateY(var(--scan-travel)); }
  29%, 100% { opacity: 0; transform: translateY(var(--scan-travel)); }
}
@keyframes ai-live-gaze {
  0% { transform: translateX(0); }
  4% { transform: translate(-8px, -2px); }
  7%, 8% { transform: translate(-2px, -2px); }
  12%, 13% { transform: translate(8px, -2px); }
  16%, 17% { transform: translate(-8px, 0); }
  21%, 22% { transform: translate(2px, 0); }
  25% { transform: translate(8px, 0); }
  28%, 29% { transform: translate(-8px, 2px); }
  32%, 33% { transform: translate(-1px, 2px); }
  37%, 38% { transform: translate(8px, 2px); }
  43%, 100% { transform: translate(0, 0); }
}
@keyframes ai-live-lens {
  0% { opacity: 0; transform: translate(0, -3px); }
  4% { opacity: 1; transform: translate(0, -3px); }
  7%, 8% { transform: translate(20px, -3px); }
  12%, 13% { opacity: 1; transform: translate(52px, -3px); }
  14.5%, 26.5% { opacity: 0.28; }
  16%, 17% { opacity: 1; transform: translate(0, 13px); }
  21%, 22% { transform: translate(29px, 13px); }
  25% { opacity: 1; transform: translate(48px, 13px); }
  28%, 29% { opacity: 1; transform: translate(0, 29px); }
  32%, 33% { transform: translate(22px, 29px); }
  37%, 38% { opacity: 1; transform: translate(50px, 29px); }
  42%, 100% { opacity: 0; transform: translate(50px, 29px); }
}
@keyframes ai-live-nudge {
  0%, 100% { transform: translateX(0); }
  7% { transform: translateX(3px); }
  14% { transform: translateX(0); }
}
@keyframes ai-live-dash {
  from { stroke-dashoffset: 0; }
  to { stroke-dashoffset: -28; }
}

@media (prefers-reduced-motion: reduce) {
  .ai-sketch .ai-sketch__svg * {
    animation: none !important;
  }
}
</style>
