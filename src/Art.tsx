// Original vector scenery. All illustrations render offline.
export function Panorama() {
  return (
    <svg
      className="panorama"
      viewBox="0 0 780 330"
      preserveAspectRatio="xMaxYMax meet"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sky" x2="0.8" y2="0.9">
          <stop stopColor="#e1f2ec" />
          <stop offset=".58" stopColor="#a6dcd7" />
          <stop offset="1" stopColor="#ffdea2" />
        </linearGradient>
        <linearGradient id="mist">
          <stop stopColor="#e1f2ec" />
          <stop offset=".21" stopColor="#e1f2ec" stopOpacity=".93" />
          <stop offset=".62" stopColor="#e1f2ec" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="dome">
          <stop stopColor="#f9f0ce" />
          <stop offset=".55" stopColor="#f7c988" />
          <stop offset=".56" stopColor="#4b9894" />
          <stop offset="1" stopColor="#215365" />
        </linearGradient>
        <g id="fir">
          <path d="M0 0l-6 18h3l-7 12h5l-8 16h10v9h6v-9h10L5 30h5L3 18h3Z" />
        </g>
      </defs>
      <path fill="url(#sky)" d="M0 0H780V330H0Z" />
      <circle cx="476" cy="140" r="69" fill="#fff4c8" />
      <g fill="none" stroke="white" strokeWidth="1.2">
        <path
          d="M224 217Q454 -31 780 80M349 230Q492 36 695 0"
          strokeDasharray="4 6"
        />
        <path d="M270 138Q496 -1 785 43" opacity=".55" />
      </g>
      <g fill="#fffdf1">
        {[
          [305, 93],
          [368, 44],
          [475, 35],
          [618, 55],
          [732, 95],
          [710, 29],
          [262, 164],
          [410, 93],
          [558, 20],
        ].map(([x, y], i) => (
          <path
            key={x}
            transform={
              "translate(" +
              x +
              " " +
              y +
              ") scale(" +
              ((i % 3) + 1) * 0.48 +
              ")"
            }
            d="M0 -8L1.5 -1.5 7 0 1.5 1.5 0 8 -1.5 1.5 -7 0 -1.5 -1.5Z"
          />
        ))}
        <path
          opacity=".82"
          d="M293 150q12-20 38-16q21-37 54-9q28-5 33 10q25-2 36 15ZM645 124q12-18 31-12q24-31 41 0q21-7 42 12Z"
        />
      </g>
      <path
        fill="#8cbfba"
        d="M0 268L285 188 333 198 407 155 455 178 497 153 612 203 740 135 790 158V330H0Z"
      />
      <path
        fill="#5b9f9e"
        d="M0 275L189 229 250 220 306 234 374 199 398 195 460 215 497 202 585 242 690 202 731 192 780 162V330H0Z"
      />
      <path
        fill="#2e797a"
        d="M0 315L271 275 338 239 392 245 465 267 560 221 626 242 780 192V330H0Z"
      />
      <g fill="#215c60">
        {Array.from({ length: 36 }, (_, i) => (
          <use
            href="#fir"
            key={i}
            transform={
              "translate(" +
              (299 + 14 * i) +
              " " +
              (236 + 32 * Math.sin(i / 7) - i * 1.24) +
              ") scale(" +
              (0.42 + ((i * 17) % 9) * 0.065) +
              ")"
            }
          />
        ))}
      </g>
      <g transform="translate(593 186)">
        <path fill="#133b48" d="M-60 -8H61V73H-60Z" />
        <path fill="#ffde9e" d="M-60 -6H0V71H-60Z" />
        <path fill="#408381" d="M0 -6H52V71H0Z" />
        <path d="M-66 -11a66 66 0 0 1 132 0Z" fill="url(#dome)" />
        <path
          d="M-46 -11Q-40 -62 -2 -77M-9 -11Q-7 -72 0 -77M42 -11Q39 -58 4 -77"
          fill="none"
          stroke="#164c57"
          strokeWidth="2"
          opacity=".45"
        />
        <path
          fill="#123c47"
          d="M-70 -16H70V-5H-70ZM-6 -15L10 -77Q34 -73 41 -63L29 -15Z"
        />
        <g transform="translate(17 -47) rotate(-32)">
          <path fill="#113d4d" d="M-10 -11H53V11H-10Z" />
          <path fill="#285e69" d="M23 -16H89V15H23Z" />
          <path fill="#73a6a2" d="M23 -15H89V-6H23Z" />
          <path fill="#0c3747" d="M80 -19H98V20H80ZM12 -16H25V16H12Z" />
          <path fill="#ffb258" d="M73 -15H80V15H73Z" />
        </g>
        {[-49, -31, -13, 9, 28, 46].map((x) => (
          <rect
            key={x}
            x={x}
            y="7"
            width="8"
            height="17"
            rx="1"
            fill={x < 0 ? "#154557" : "#ffd18a"}
          />
        ))}
        <path fill="#102f40" d="M-71 32H69V39H-71Z" />
        <path
          stroke="#123d4d"
          fill="none"
          strokeWidth="2"
          d="M-70 35V20H66V35M-55 20V35M-38 20V35M-19 20V35M0 20V35M20 20V35M40 20V35M56 20V35"
        />
      </g>
      <path
        fill="#174b54"
        d="M86 330Q311 245 440 275Q556 208 718 255L780 211V330Z"
      />
      <path
        fill="#f7c987"
        d="M580 246Q519 258 587 278Q653 298 531 330H426Q610 294 552 279Q494 257 580 246Z"
      />
      <g fill="#103942">
        {Array.from({ length: 13 }, (_, i) => (
          <use
            href="#fir"
            key={i}
            transform={
              "translate(" +
              (654 + i * 12) +
              " " +
              (243 - i * 7 - ((i * 5) % 8) * 6) +
              ") scale(" +
              (1 + ((i * 3) % 7) * 0.24) +
              ")"
            }
          />
        ))}
        <path d="M550 330Q685 260 780 212V330ZM140 330L374 269 469 309 517 330Z" />
        <use href="#fir" transform="translate(423 228) scale(1.4)" />
        <use href="#fir" transform="translate(401 242) scale(1.15)" />
      </g>
      <path fill="url(#mist)" d="M0 0H780V330H0Z" />
    </svg>
  );
}
export function Cover({ paper }: { paper: boolean }) {
  return (
    <svg viewBox="0 0 136 124" aria-hidden="true" className="cover">
      <rect
        width="136"
        height="124"
        rx="13"
        fill={paper ? "#e8e4f8" : "#d9f0ed"}
      />
      {paper ? (
        <>
          <circle cx="84" cy="48" r="32" fill="#c2b9eb" />
          <g transform="rotate(-9 68 62)">
            <rect x="40" y="19" width="66" height="82" rx="5" fill="#433b7a" />
            <rect
              x="36"
              y="15"
              width="66"
              height="82"
              rx="5"
              fill="#fff9eb"
              stroke="#4d4782"
              strokeWidth="3"
            />
            <path
              stroke="#8075b5"
              strokeWidth="3"
              d="M51 31H87M51 39H77M51 48H86M51 56H72"
            />
            <path fill="#ff9064" d="M78 15h12v25l-6-5-6 5Z" />
          </g>
          <path
            fill="#5a529d"
            d="M15 70q25-7 46 7q17-12 48-7v32q-29-3-48 6q-23-9-46-6Z"
          />
          <path
            fill="ivory"
            d="M19 65q25-4 42 9q18-12 44-9v33q-25-4-44 6q-19-10-42-6Z"
          />
          <path
            stroke="#9f90c9"
            strokeWidth="2"
            fill="none"
            d="M61 75v29M24 75q16-1 29 6M24 82q16-1 29 6M70 81q14-8 29-7M70 88q14-8 29-7"
          />
        </>
      ) : (
        <>
          <circle cx="91" cy="35" r="19" fill="#ffbe62" />
          <path fill="#a1d1bd" d="M0 71L42 42 87 72 136 49V110H0Z" />
          <path fill="#fff1cd" d="M23 54H110V105H23Z" />
          <path fill="#276575" d="M18 52H115V59H18ZM51 40H82V104H51Z" />
          <path fill="#f38c56" d="M44 43L66 26 89 43Z" />
          <circle fill="#fff" cx="67" cy="54" r="7" />
          <path stroke="#285267" d="M67 49V54H71" />
          {[31, 42, 88, 99].map((x) => (
            <path
              key={x}
              stroke="#397781"
              strokeWidth="7"
              d={"M" + x + " 65v11m0 6v11"}
            />
          ))}
          <path
            fill="#449589"
            d="M0 97Q48 80 136 99V112Q136 124 124 124H12Q0 124 0 112Z"
          />
          <path fill="#ffdb99" d="M63 92H74L100 124H40Z" />
          {[16, 114, 125].map((x) => (
            <g key={x}>
              <ellipse
                fill="#176361"
                cx={x}
                cy={x === 114 ? 70 : 79}
                rx="10"
                ry="22"
              />
              <path stroke="#164451" strokeWidth="3" d={"M" + x + " 78v28"} />
            </g>
          ))}
        </>
      )}
    </svg>
  );
}
