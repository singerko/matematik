import React from 'react';

interface Props { jumping: boolean; onPlatform: boolean; direction: 1 | -1; }

const RunnerFox: React.FC<Props> = ({ jumping, onPlatform, direction }) => (
    <div className={`runner-fox ${jumping ? 'fox-jumping' : 'fox-running'} ${onPlatform ? 'fox-platform' : ''} ${direction < 0 ? 'fox-left' : ''}`} aria-label="Bežiaca líška">
        <svg viewBox="0 0 150 120" role="img">
            <g className="fox-tail">
                <path d="M56 77C28 82 26 63 5 54C-2 92 19 109 55 94Z" fill="#ff7821" stroke="#632334" strokeWidth="4"/>
                <path d="M7 58Q5 81 17 89L19 80L28 85L26 73Q19 65 7 58" fill="#fff9de"/>
            </g>
            <g className="fox-body"><ellipse cx="79" cy="73" rx="39" ry="27" fill="#f97316" stroke="#7c2d12" strokeWidth="4"/><path d="M63 76c8 15 26 17 38 2-3 21-32 25-45 7z" fill="#fff7ed"/></g>
            <g className="fox-leg fox-leg-back"><path d="M60 86l-5 24h17l1-23" fill="#ea580c" stroke="#7c2d12" strokeWidth="4" strokeLinecap="round"/><path d="M54 108h20" stroke="#431407" strokeWidth="6" strokeLinecap="round"/></g>
            <g className="fox-leg fox-leg-front"><path d="M94 87l3 23h18l-8-27" fill="#f97316" stroke="#7c2d12" strokeWidth="4" strokeLinecap="round"/><path d="M97 109h19" stroke="#431407" strokeWidth="6" strokeLinecap="round"/></g>
            <g strokeLinejoin="round" strokeWidth="4">
                <rect x="44" y="46" width="36" height="34" rx="10" stroke="#382948" fill="#3ba8cc"/>
                <path d="M45 55Q59 72 78 55" stroke="#382948" fill="#65e0e0"/>
                <circle cx="60" cy="63" r="5" fill="#ffda54"/>
                <path d="M88 61Q65 40 32 41L44 51L32 58L78 69Q93 83 117 67L111 54Z" fill="#ed3455" stroke="#802343"/>
                <g className="fox-head">
                    <path d="M78 32L73 4Q91 8 100 19L118 19Q130 7 143 5L139 34Q146 48 137 58C124 74 87 70 76 56L69 48L76 49Z" fill="#ff8b23" stroke="#652432"/>
                    <path d="M80 13L84 29L94 21ZM136 14L126 22L135 29Z" fill="#93333c"/>
                    <path d="M77 46Q93 40 113 53Q130 39 140 46C135 71 86 73 77 46" fill="#fffae5"/>
                    {[99,129].map(x=><g key={x}>
                        <ellipse cx={x} cy="38" rx="6" ry="8" fill="#2c1a32"/>
                        <circle cx={x+2} cy="35" r="2.6" fill="white"/>
                    </g>)}
                    <path d="M107 48Q114 44 121 48Q114 60 107 48" fill="#281933"/>
                    <path d="M106 55Q114 64 122 55" stroke="#622430" strokeWidth="2.6" fill="none" strokeLinecap="round"/>
                    <ellipse cx="89" cy="49" rx="6" ry="3" fill="#ffaaa1"/>
                </g>
            </g>
        </svg>
        <span className="fox-shadow" />
    </div>
);

export default RunnerFox;
