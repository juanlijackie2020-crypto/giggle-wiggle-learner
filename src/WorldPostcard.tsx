/** Original lightweight isometric artwork for navigation, not the playable world. */
export function WorldPostcard({ level }: { level: 1 | 2 | 3 }) {
  const trees = [
    [95, 104],
    [124, 79],
    [246, 79],
    [269, 114],
  ];
  const tile = (x: number, y: number, color: string, key: number) => (
    <g key={key} transform={`translate(${x} ${y})`}>
      <path d="M0 0 27 -14 54 0 27 15Z" fill={color} />
      <path
        d="M0 0 27 15 27 28 0 13Z"
        fill={color}
        style={{ filter: "brightness(.82)" }}
      />
      <path
        d="M27 15 54 0 54 13 27 28Z"
        fill={color}
        style={{ filter: "brightness(.64)" }}
      />
    </g>
  );
  return (
    <svg
      className={`world-postcard postcard-${level}`}
      viewBox="0 0 360 240"
      aria-hidden="true"
    >
      <ellipse
        cx="180"
        cy="211"
        rx="105"
        ry="12"
        fill="#183958"
        opacity=".12"
      />
      <g className="postcard-clouds" fill="#fff" opacity=".85">
        <path d="M33 67h48v-9H67V46H49v12H33Z" />
        <path d="M278 39h53v-9h-12V18h-23v12h-18Z" />
      </g>
      <circle
        cx="274"
        cy="53"
        r="23"
        fill={level === 2 ? "#ffe389" : "#fff6c4"}
      />
      <g className="postcard-island">
        <path
          d="M57 139 180 76 303 139 180 203Z"
          fill={level === 1 ? "#8bd36c" : level === 2 ? "#f5d295" : "#e4f1ff"}
        />
        <path
          d="M57 139 180 203 180 228 57 164Z"
          fill={level === 1 ? "#c39669" : level === 2 ? "#ca8b5b" : "#9db6e3"}
        />
        <path
          d="M180 203 303 139 303 164 180 228Z"
          fill={level === 1 ? "#916d50" : level === 2 ? "#a36b49" : "#6c8fc4"}
        />
        {level === 1 && (
          <>
            <path d="M106 115 128 104 253 165 228 178Z" fill="#6ad6e8" />
            <path
              d="M139 144 180 122 198 131 157 153Z"
              fill="#ffe2ac"
              stroke="#b68555"
              strokeWidth="3"
            />
            {trees.map(([x, y], i) => (
              <g key={i} transform={`translate(${x} ${y})`}>
                <path d="M-5 0h10v35H-5Z" fill="#997049" />
                <path
                  d="M-25 -23 0 -38 27 -23 27 9 0 24 -25 9Z"
                  fill={i % 2 ? "#388d69" : "#43ac70"}
                />
                <path d="M-25 -23 0 -38 27 -23 0 -7Z" fill="#a1e483" />
                <path d="M0 -7 27 -23 27 9 0 24Z" fill="#287a60" />
              </g>
            ))}
            <path
              d="M206 140 218 118 232 137 219 159Z"
              fill="#ffca5d"
              stroke="#fff2b7"
              strokeWidth="3"
            />
            <path
              d="M92 169h8m-4 -4v8m139 -1h8m-4 -4v8"
              stroke="#fff8da"
              strokeWidth="4"
            />
          </>
        )}
        {level === 2 && (
          <>
            <path d="M155 150 220 114 264 139 199 175Z" fill="#e4ad66" />
            <path d="M160 144V87l57 -29 50 28v59l-52 30Z" fill="#ddb577" />
            <path d="M160 87 217 58 267 86 211 117Z" fill="#fff0bf" />
            <path d="M211 117v58l56 -30V86Z" fill="#bd8752" />
            <path d="M174 112v37l22 12v-37Z" fill="#694c43" />
            <path d="M151 84 217 49 278 82 211 119Z" fill="#f7cf88" />
            <path d="M155 77 218 44 276 76 211 110Z" fill="#fff1c7" />
            <ellipse cx="106" cy="151" rx="29" ry="13" fill="#55c6cf" />
            <path d="M110 140V93" stroke="#99704e" strokeWidth="8" />
            <path
              d="M110 96 74 91 96 80 111 88 130 72 145 86Z"
              fill="#459c72"
            />
            <path d="M228 98 236 88 244 98 236 108Z" fill="#68dad7" />
          </>
        )}
        {level === 3 && (
          <>
            {["#ff9f9f", "#ffdb84", "#8ae0c5", "#acb0fa"].map((color, i) =>
              tile(74 + i * 43, 153 - i * 22, color, i),
            )}
            <path
              d="M222 68V32m0 1 30 7 -30 13"
              fill="#ffb456"
              stroke="#f8fbff"
              strokeWidth="4"
            />
            <path d="M67 127h48v-12H99v-13H81v13H67Z" fill="#fff" />
            <path d="M251 159h50v-12h-13v-13h-23v13h-14Z" fill="#fff" />
            <path
              d="m180 63 5 10 12 2 -9 8 2 12 -10 -6 -10 6 2 -12 -9 -8 12 -2Z"
              fill="#ffd66b"
            />
          </>
        )}
      </g>
    </svg>
  );
}
