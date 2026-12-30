import * as React from 'react'
import { CheckCircle2, FileText, Lock, Scale, Sparkles } from 'lucide-react'
import { resolveThemeMode, useUiStore } from '@/store/uiStore'

/**
 * Friendly animated graph visual for the right column of the hero section.
 * Light mode retains the deep purple, rose pink, and cobalt blue palette;
 * dark mode switches strictly to Pure Carbon, Champagne Gold, and Warm Saffron.
 */
export function AnimatedGraphVisual(): React.ReactElement {
  const themeMode = useUiStore((s) => s.themeMode)
  const isDark = resolveThemeMode(themeMode) === 'dark'

  const gridStroke = isDark ? 'rgba(224, 169, 109, 0.14)' : '#e4dcf0'
  const baseEdgeStroke = isDark ? '#2d2d37' : '#d8cce8'
  const edgeStart = isDark ? '#b45309' : '#5b21b6'
  const edgeMid = isDark ? '#e0a96d' : '#db2777'
  const edgeEnd = isDark ? '#f97316' : '#2563eb'

  const nodeFill = isDark ? '#16161a' : '#ffffff'
  const nodeInkPrimary = isDark ? '#f5f3ef' : '#141126'
  const nodeInkMuted = isDark ? '#9ca3af' : '#6b6484'

  const node1Stroke = isDark ? 'rgba(224, 169, 109, 0.36)' : '#cfc2e3'
  const node1Dot = isDark ? '#e0a96d' : '#6d28d9'
  const node2Stroke = isDark ? 'rgba(245, 158, 11, 0.38)' : '#f5d0fe'
  const node2Dot = isDark ? '#f59e0b' : '#db2777'
  const node3Stroke = isDark ? 'rgba(249, 115, 22, 0.38)' : '#bfdbfe'
  const node3Dot = isDark ? '#f97316' : '#2563eb'

  const eligibleFill = isDark ? 'rgba(21, 128, 61, 0.18)' : '#f0fdf4'
  const eligibleStroke = isDark ? 'rgba(74, 222, 128, 0.38)' : '#86efac'
  const eligibleDot = isDark ? '#4ade80' : '#15803d'
  const eligibleTitle = isDark ? '#4ade80' : '#15803d'
  const eligibleSub = isDark ? '#86efac' : '#166534'

  const chartLineGrid = isDark ? 'rgba(224, 169, 109, 0.16)' : '#e4dcf0'
  const areaStops = isDark
    ? [
        { color: '#b45309', opacity: 0.26 },
        { color: '#e0a96d', opacity: 0.18 },
        { color: '#f97316', opacity: 0.04 },
      ]
    : [
        { color: '#6d28d9', opacity: 0.22 },
        { color: '#db2777', opacity: 0.16 },
        { color: '#2563eb', opacity: 0.03 },
      ]
  const bars = isDark
    ? [
        { x: 358, y: 42, h: 40, fill: '#92400e', delay: '0s' },
        { x: 374, y: 28, h: 54, fill: '#d97706', delay: '0.25s' },
        { x: 390, y: 34, h: 48, fill: '#e0a96d', delay: '0.5s' },
        { x: 406, y: 20, h: 62, fill: '#f59e0b', delay: '0.75s' },
        { x: 422, y: 14, h: 68, fill: '#f97316', delay: '1s' },
      ]
    : [
        { x: 358, y: 42, h: 40, fill: '#ddd6fe', delay: '0s' },
        { x: 374, y: 28, h: 54, fill: '#a855f7', delay: '0.25s' },
        { x: 390, y: 34, h: 48, fill: '#db2777', delay: '0.5s' },
        { x: 406, y: 20, h: 62, fill: '#6d28d9', delay: '0.75s' },
        { x: 422, y: 14, h: 68, fill: '#2563eb', delay: '1s' },
      ]

  return (
    <div
      aria-hidden="true"
      className="relative mx-auto w-full max-w-[560px] rounded-2xl border border-border-strong bg-bg-surface/95 p-5 shadow-lg backdrop-blur-md sm:p-6"
    >
      {/* Card Header */}
      <div className="mb-4 flex items-center justify-between gap-3 border-b border-border-subtle pb-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl sg-brand-gradient text-white shadow-xs">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-semibold text-ink-primary">
              How Your Eligibility Check Works
            </p>
            <p className="text-xs text-ink-muted">
              Your Details → Official Rules → Quote Found on Page
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-status-eligibleBorder bg-status-eligibleBg px-2.5 py-1 text-xs font-medium text-status-eligible">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Quote found on page
        </span>
      </div>

      {/* Directed Flow Graph */}
      <div className="relative overflow-hidden rounded-xl border border-border-subtle bg-bg-canvas p-3">
        <svg
          viewBox="0 0 460 175"
          className="h-auto w-full"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern id="sgGrid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" stroke={gridStroke} strokeWidth="0.7" />
            </pattern>
            <linearGradient id="sgEdgePrimary" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={edgeStart} />
              <stop offset="100%" stopColor={edgeMid} />
            </linearGradient>
            <linearGradient id="sgEdgeSecondary" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={edgeMid} />
              <stop offset="100%" stopColor={edgeEnd} />
            </linearGradient>
          </defs>

          <rect width="460" height="175" rx="8" fill="url(#sgGrid)" opacity="0.7" />

          {/* Static base edges */}
          <path d="M 104 88 C 145 88, 150 42, 184 42" stroke={baseEdgeStroke} strokeWidth="2" />
          <path d="M 104 88 C 145 88, 150 134, 184 134" stroke={baseEdgeStroke} strokeWidth="2" />
          <path d="M 288 42 C 324 42, 324 88, 356 88" stroke={baseEdgeStroke} strokeWidth="2" />
          <path d="M 288 134 C 324 134, 324 88, 356 88" stroke={baseEdgeStroke} strokeWidth="2" />

          {/* Animated flowing dash edges */}
          <path
            d="M 104 88 C 145 88, 150 42, 184 42"
            stroke="url(#sgEdgePrimary)"
            strokeWidth="2.4"
            strokeLinecap="round"
            className="sg-animate-dash-flow"
          />
          <path
            d="M 104 88 C 145 88, 150 134, 184 134"
            stroke="url(#sgEdgePrimary)"
            strokeWidth="2.4"
            strokeLinecap="round"
            className="sg-animate-dash-flow"
          />
          <path
            d="M 288 42 C 324 42, 324 88, 356 88"
            stroke="url(#sgEdgeSecondary)"
            strokeWidth="2.4"
            strokeLinecap="round"
            className="sg-animate-dash-flow"
          />
          <path
            d="M 288 134 C 324 134, 324 88, 356 88"
            stroke="url(#sgEdgeSecondary)"
            strokeWidth="2.4"
            strokeLinecap="round"
            className="sg-animate-dash-flow"
          />

          {/* Node 1: Your Details */}
          <rect x="12" y="64" width="94" height="48" rx="10" fill={nodeFill} stroke={node1Stroke} />
          <circle cx="26" cy="80" r="4" fill={node1Dot} className="sg-animate-node-pulse" />
          <text x="35" y="84" fontSize="10.5" fontWeight="600" fill={nodeInkPrimary}>
            Your Details
          </text>
          <text x="22" y="100" fontSize="9.2" fill={nodeInkMuted}>
            Income &amp; Course
          </text>

          {/* Node 2: Official PDFs */}
          <rect x="182" y="18" width="106" height="48" rx="10" fill={nodeFill} stroke={node2Stroke} />
          <circle
            cx="196"
            cy="34"
            r="4"
            fill={node2Dot}
            className="sg-animate-node-pulse"
            style={{ animationDelay: '0.4s' }}
          />
          <text x="206" y="38" fontSize="10.5" fontWeight="600" fill={nodeInkPrimary}>
            Official PDFs
          </text>
          <text x="192" y="54" fontSize="9.2" fill={nodeInkMuted}>
            Finds Exact Pages
          </text>

          {/* Node 3: Clear Rules */}
          <rect x="182" y="110" width="106" height="48" rx="10" fill={nodeFill} stroke={node3Stroke} />
          <circle
            cx="196"
            cy="126"
            r="4"
            fill={node3Dot}
            className="sg-animate-node-pulse"
            style={{ animationDelay: '0.8s' }}
          />
          <text x="206" y="130" fontSize="10.5" fontWeight="600" fill={nodeInkPrimary}>
            Clear Rules
          </text>
          <text x="192" y="146" fontSize="9.2" fill={nodeInkMuted}>
            Checks Each Step
          </text>

          {/* Node 4: Result + Proof */}
          <rect x="354" y="64" width="94" height="48" rx="10" fill={eligibleFill} stroke={eligibleStroke} />
          <circle
            cx="368"
            cy="80"
            r="4"
            fill={eligibleDot}
            className="sg-animate-node-pulse"
            style={{ animationDelay: '1.2s' }}
          />
          <text x="378" y="84" fontSize="10.5" fontWeight="700" fill={eligibleTitle}>
            ELIGIBLE
          </text>
          <text x="364" y="100" fontSize="9.2" fill={eligibleSub}>
            With PDF Proof [1]
          </text>
        </svg>
      </div>

      {/* Animated Match & Confidence Graph */}
      <div className="mt-4 rounded-xl border border-border-subtle bg-bg-canvas p-3.5">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-semibold text-ink-secondary">
            Step-by-Step Scholarship Match
          </span>
          <span className="font-semibold text-accent-pink">English &amp; हिन्दी</span>
        </div>

        <svg
          viewBox="0 0 440 96"
          className="h-24 w-full"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="sgAreaGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={areaStops[0].color} stopOpacity={areaStops[0].opacity} />
              <stop offset="55%" stopColor={areaStops[1].color} stopOpacity={areaStops[1].opacity} />
              <stop offset="100%" stopColor={areaStops[2].color} stopOpacity={areaStops[2].opacity} />
            </linearGradient>
            <linearGradient id="sgLineGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={edgeStart} />
              <stop offset="50%" stopColor={edgeMid} />
              <stop offset="100%" stopColor={edgeEnd} />
            </linearGradient>
          </defs>

          <line x1="0" y1="22" x2="340" y2="22" stroke={chartLineGrid} strokeDasharray="3 4" />
          <line x1="0" y1="52" x2="340" y2="52" stroke={chartLineGrid} strokeDasharray="3 4" />
          <line x1="0" y1="82" x2="340" y2="82" stroke={chartLineGrid} />

          <path
            d="M 4 74 C 46 72, 68 56, 108 58 C 148 60, 172 34, 214 36 C 254 38, 286 18, 336 16 L 336 82 L 4 82 Z"
            fill="url(#sgAreaGrad)"
          />

          <path
            d="M 4 74 C 46 72, 68 56, 108 58 C 148 60, 172 34, 214 36 C 254 38, 286 18, 336 16"
            stroke="url(#sgLineGrad)"
            strokeWidth="2.8"
            strokeLinecap="round"
            className="sg-animate-graph-draw"
          />

          <circle cx="336" cy="16" r="4.5" fill={edgeEnd} className="sg-animate-node-pulse" />

          {bars.map((bar) => (
            <rect
              key={bar.x}
              x={bar.x}
              y={bar.y}
              width="10"
              height={bar.h}
              rx="3"
              fill={bar.fill}
              className="sg-animate-bar-breathe"
              style={{ animationDelay: bar.delay }}
            />
          ))}
        </svg>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-2.5 text-xs text-ink-secondary">
          <span className="inline-flex items-center gap-1.5">
            <Scale className="h-3.5 w-3.5 text-accent-primary" />
            Real Official Rules
          </span>
          <span className="inline-flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 text-accent-pink" />
            Page-Level Proof
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-accent-blue" />
            Nothing Saved
          </span>
        </div>
      </div>
    </div>
  )
}
