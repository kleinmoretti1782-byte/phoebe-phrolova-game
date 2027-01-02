import React from 'react';
import type { PerfTelemetry } from '../game/types';

interface PerfMonitorOverlayProps {
  perf: PerfTelemetry;
}

/**
 * Engine 2.0 Lightweight Performance Telemetry Overlay (zero backdrop-filter blur).
 * Toggled via Settings -> 「显示引擎性能监控」 (off by default).
 */
export const PerfMonitorOverlay: React.FC<PerfMonitorOverlayProps> = ({ perf }) => {
  const fpsColor = perf.fps >= 55 ? '#4ade80' : perf.fps >= 38 ? '#fde047' : '#fb7185';
  const logicColor = perf.logicMs <= 3.5 ? '#4ade80' : perf.logicMs <= 8 ? '#fde047' : '#fb7185';

  return (
    <div
      data-testid="perf-monitor-overlay"
      className="pointer-events-none fixed left-2 top-[128px] z-20 flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-xl border border-white/30 bg-[#120d16]/85 px-2.5 py-1 font-mono text-[10px] font-bold text-[#f8fafc] shadow-md sm:left-3 sm:top-[142px] sm:text-[11px]"
    >
      <span style={{ color: fpsColor }}>FPS {perf.fps}</span>
      <span className="text-white/30">|</span>
      <span style={{ color: logicColor }}>逻辑 {perf.logicMs.toFixed(2)}ms</span>
      <span className="text-white/30">|</span>
      <span className="text-[#7dd3fc]">渲染 {perf.renderMs.toFixed(2)}ms</span>
      <span className="text-white/30">|</span>
      <span className="text-[#fde047]">实体 {perf.activeEntities}</span>
      <span className="text-white/30">|</span>
      <span className="text-[#c084fc]">池复用 {perf.poolReusePct.toFixed(1)}%</span>
      <span className="hidden text-white/30 sm:inline">|</span>
      <span className="hidden text-[#94a3b8] sm:inline">区块 {perf.visibleChunks} · 哈希 {perf.spatialMs.toFixed(2)}ms</span>
    </div>
  );
};
