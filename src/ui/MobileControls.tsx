import React, { useEffect, useRef, useState } from 'react';
import { getEchoUrl } from '../engine/AssetLoader';
import type { InputManager } from '../engine/InputManager';
import { ECHO_DEFS } from '../game/EchoSystem';
import type { HudSnapshot } from '../game/types';

interface MobileControlsProps {
  hud: HudSnapshot;
  input: InputManager;
  onTriggerDualUlt: () => void;
  /** Reserved for Milestone 3/4 2P co-op downed-teammate rescue prompt */
  coopRescueAvailable?: boolean;
  onCoopRescue?: () => void;
}

const JOY_MAX_R = 46;

export const MobileControls: React.FC<MobileControlsProps> = ({
  hud,
  input,
  onTriggerDualUlt,
  coopRescueAvailable = false,
  onCoopRescue,
}) => {
  // === Left Floating Dynamic Virtual Joystick (isolated pointerId!) ===
  const joyPointerId = useRef<number | null>(null);
  const [joyState, setJoyState] = useState<{
    active: boolean;
    baseX: number;
    baseY: number;
    dx: number;
    dy: number;
  }>({ active: false, baseX: 0, baseY: 0, dx: 0, dy: 0 });

  // === Right Attack Hold & E Hold Charge Rings (isolated pointerIds!) ===
  const atkPointerId = useRef<number | null>(null);
  const atkDownTime = useRef<number>(0);
  const [atkCharge, setAtkCharge] = useState(0);

  const skillPointerId = useRef<number | null>(null);
  const skillDownTime = useRef<number>(0);
  const [skillCharge, setSkillCharge] = useState(0);

  const dodgePointerId = useRef<number | null>(null);
  const tacticalPointerId = useRef<number | null>(null);

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const now = performance.now();
      if (atkPointerId.current !== null) {
        setAtkCharge(Math.min(1, (now - atkDownTime.current) / 360));
      }
      if (skillPointerId.current !== null) {
        setSkillCharge(Math.min(1, (now - skillDownTime.current) / 420));
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      input.setVirtualMove(0, 0);
      input.setTouchAttackDown(false);
      input.setTouchSkillDown(false);
      input.setTouchDodgeDown(false);
      input.setTouchTacticalDown(false);
      input.setTouchRescueDown(false);
    };
  }, [input]);

  // --- Joystick Pointer Handlers ---
  const onJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== null) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    setJoyState({ active: true, baseX: e.clientX, baseY: e.clientY, dx: 0, dy: 0 });
    input.setVirtualMove(0, 0);
  };

  const onJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.preventDefault();
    setJoyState((prev) => {
      const rawX = e.clientX - prev.baseX;
      const rawY = e.clientY - prev.baseY;
      const dist = Math.hypot(rawX, rawY);
      const clamped = Math.min(JOY_MAX_R, dist);
      const nx = dist > 2 ? (rawX / dist) * (clamped / JOY_MAX_R) : 0;
      const ny = dist > 2 ? (rawY / dist) * (clamped / JOY_MAX_R) : 0;
      input.setVirtualMove(nx, ny);
      return {
        ...prev,
        dx: dist > 0 ? (rawX / dist) * clamped : 0,
        dy: dist > 0 ? (rawY / dist) * clamped : 0,
      };
    });
  };

  const onJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.preventDefault();
    joyPointerId.current = null;
    setJoyState((prev) => ({ ...prev, active: false, dx: 0, dy: 0 }));
    input.setVirtualMove(0, 0);
  };

  // --- Attack Hold Button ---
  const onAtkDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (atkPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    atkPointerId.current = e.pointerId;
    atkDownTime.current = performance.now();
    setAtkCharge(0);
    input.setTouchAttackDown(true);
  };

  const onAtkUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (atkPointerId.current !== e.pointerId) return;
    e.preventDefault();
    atkPointerId.current = null;
    setAtkCharge(0);
    input.setTouchAttackDown(false);
  };

  // --- E Skill Tap / Hold Button ---
  const onSkillDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (skillPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    skillPointerId.current = e.pointerId;
    skillDownTime.current = performance.now();
    setSkillCharge(0);
    input.setTouchSkillDown(true);
  };

  const onSkillUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (skillPointerId.current !== e.pointerId) return;
    e.preventDefault();
    skillPointerId.current = null;
    setSkillCharge(0);
    input.setTouchSkillDown(false);
  };

  // --- Dodge / Phoebe Glide Hold Button ---
  const onDodgeDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (dodgePointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dodgePointerId.current = e.pointerId;
    input.setTouchDodgeDown(true);
  };

  const onDodgeUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (dodgePointerId.current !== e.pointerId) return;
    e.preventDefault();
    dodgePointerId.current = null;
    input.setTouchDodgeDown(false);
  };

  // --- Tactical (RMB) Tap / Hold Button (supports Zani Hold-Guard & Release-Parry!) ---
  const onTacticalDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (tacticalPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    tacticalPointerId.current = e.pointerId;
    input.setTouchTacticalDown(true);
  };

  const onTacticalUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (tacticalPointerId.current !== e.pointerId) return;
    e.preventDefault();
    tacticalPointerId.current = null;
    input.setTouchTacticalDown(false);
  };

  const leader = hud.leader;
  const isPhoebe = leader === 'phoebe';
  const isPhrolova = leader === 'phrolova';
  const isZani = leader === 'zani';
  const isShorekeeper = leader === 'shorekeeper';
  const mainEcho = hud.equippedEchoes[0] ?? null;
  const notesFull = hud.phrolovaNotes.length >= 6;
  const prayerFull = hud.phoebePrayer >= 100;
  const eCd = isPhoebe
    ? hud.phoebeSkillCd
    : isPhrolova
      ? (hud.requiemReady ? 0 : hud.phrolovaSkillCd)
      : isZani
        ? hud.zaniSkillCd
        : hud.shorekeeperSkillCd;
  const rmbCd = isPhoebe
    ? (hud.phoebeShieldActive ? 0 : hud.phoebeShieldCd)
    : isPhrolova
      ? hud.phrolovaWaltzCd
      : isZani
        ? (hud.zaniGuardActive ? 0 : hud.zaniGuardCd)
        : (hud.shorekeeperShieldActive ? 0 : hud.shorekeeperShieldCd);
  const rCd = isPhoebe ? hud.phoebeLibCd : isPhrolova ? hud.phrolovaLibCd : isZani ? hud.zaniLibCd : hud.shorekeeperLibCd;
  const dualReady = hud.dualUltCharge >= 100;
  const atkRingColor = isPhoebe ? '#fde047' : isZani ? '#f97316' : isShorekeeper ? '#38bdf8' : '#ff2a55';
  const activeGliding = isPhoebe ? hud.phoebeGliding : isShorekeeper ? hud.shorekeeperGliding : false;
  const activeStamina = isPhoebe ? hud.phoebeStamina : isShorekeeper ? hud.shorekeeperStamina : 100;
  const staminaRatio = Math.max(0, Math.min(1, activeStamina / 100));

  return (
    <div className="pointer-events-none absolute inset-0 z-20 select-none" style={{ touchAction: 'none' }}>
      {/* LEFT HALF: Dynamic Floating Virtual Joystick Touch Pad */}
      <div
        onPointerDown={onJoyDown}
        onPointerMove={onJoyMove}
        onPointerUp={onJoyUp}
        onPointerCancel={onJoyUp}
        className="pointer-events-auto absolute bottom-0 left-0 top-[76px] w-[42vw]"
        style={{ touchAction: 'none' }}
      >
        {!joyState.active && (
          <div
            className="pointer-events-none absolute bottom-6 flex h-24 w-24 items-center justify-center rounded-full border-2 border-dashed border-white/45 bg-[#1f1620]/20 text-[10px] font-black text-white/75"
            style={{ left: 'max(18px, env(safe-area-inset-left))' }}
          >
            移动摇杆
          </div>
        )}
      </div>

      {/* Rendered Floating Joystick Base + Knob */}
      {joyState.active && (
        <div
          className="pointer-events-none fixed z-30 flex h-[108px] w-[108px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white/70 bg-[#1f1620]/35"
          style={{ left: joyState.baseX, top: joyState.baseY }}
        >
          <div
            className="h-11 w-11 rounded-full border-2 border-ink bg-[#fef08a]/90 shadow-md"
            style={{ transform: `translate(${joyState.dx}px, ${joyState.dy}px)` }}
          />
        </div>
      )}

      {/* CONTEXTUAL POPUP ACTION BUTTONS (Single horizontal row right between Style badge & R button — zero overlap!) */}
      <div
        className="pointer-events-auto absolute bottom-[216px] flex flex-row flex-wrap items-center justify-end gap-1.5"
        style={{ right: 'max(10px, env(safe-area-inset-right))', touchAction: 'none' }}
      >
        {(dualReady || Boolean(hud.coopOverloadBanner && !hud.coopOverloadBanner.isInitiator)) && (
          <button
            type="button"
            onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); onTriggerDualUlt(); }}
            className="storybook-btn flex min-h-[42px] animate-pulse items-center justify-center rounded-2xl bg-gradient-to-r from-[#fde047] via-[#fb7185] to-[#c084fc] px-3 py-1 text-[11px] font-black text-ink ring-2 ring-white"
          >
            {hud.coopOverloadBanner && !hud.coopOverloadBanner.isInitiator ? '⚡ G 超载响应!' : '✦ G 合体核爆!'}
          </button>
        )}

        {(hud.coopDownedMate?.canRescueNow || coopRescueAvailable) && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              input.setTouchRescueDown(true);
              onCoopRescue?.();
            }}
            onPointerUp={(e) => { e.preventDefault(); input.setTouchRescueDown(false); }}
            onPointerCancel={() => input.setTouchRescueDown(false)}
            className="storybook-btn relative flex min-h-[46px] animate-pulse items-center justify-center overflow-hidden rounded-2xl bg-[#4ade80] px-3.5 py-1.5 text-xs font-black text-[#14532d] ring-2 ring-white"
          >
            <span className="relative z-10">
              💖 长按救援 {hud.coopDownedMate && hud.coopDownedMate.rescueProgress > 0.01 ? `${Math.round(hud.coopDownedMate.rescueProgress * 100)}%` : '(2.5s)'}
            </span>
            {hud.coopDownedMate && hud.coopDownedMate.rescueProgress > 0.01 && (
              <div
                className="pointer-events-none absolute inset-y-0 left-0 bg-[#16a34a]/45"
                style={{ width: `${Math.round(hud.coopDownedMate.rescueProgress * 100)}%` }}
              />
            )}
          </button>
        )}

        {hud.nearbyEchoDropName && (
          <button
            type="button"
            onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); input.triggerAbsorb(); }}
            className="storybook-btn flex min-h-[40px] animate-bounce items-center justify-center rounded-2xl bg-[#fef08a] px-2.5 py-1 text-[11px] font-black text-ink"
          >
            吸收 (F)
          </button>
        )}

        {(hud.grappleLockedBoss || hud.hasGrappleTarget) && (
          <button
            type="button"
            onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); input.triggerGrapple(); }}
            className={`storybook-btn flex min-h-[40px] items-center justify-center rounded-2xl px-2.5 py-1 text-[11px] font-black ${
              hud.grappleLockedBoss ? 'animate-pulse bg-[#fde047] text-[#991b1b] ring-2 ring-[#dc2626]' : 'bg-[#cffafe] text-ink'
            }`}
          >
            {hud.grappleLockedBoss ? '下落猛击 (T)!' : '钩锁 (T)'}
          </button>
        )}
      </div>

      {/* RIGHT WUWA FAN SKILL WHEEL (Compact 226x204px corner arc, isolated multi-touch!) */}
      <div
        className="pointer-events-none absolute bottom-2.5 h-[204px] w-[226px]"
        style={{ right: 'max(10px, env(safe-area-inset-right))', touchAction: 'none' }}
      >
        {/* 1. Core Attack / Hold Heavy Button (Bottom-Right 74x74) */}
        <button
          type="button"
          onPointerDown={onAtkDown}
          onPointerUp={onAtkUp}
          onPointerCancel={onAtkUp}
          className={`pointer-events-auto storybook-btn absolute bottom-1 right-1 flex h-[74px] w-[74px] flex-col items-center justify-center rounded-full ${
            (isPhrolova && notesFull) || (isZani && hud.zaniBerserkSec > 0) ? 'animate-pulse bg-[#fb7185] text-white' :
            (isPhoebe && prayerFull) ? 'animate-pulse bg-[#fde047] text-ink' :
            'bg-white/95 text-ink'
          }`}
          style={{ touchAction: 'none' }}
        >
          <svg className="pointer-events-none absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 80 80">
            <circle cx="40" cy="40" r="35" fill="none" stroke="rgba(0,0,0,0.12)" strokeWidth="5" />
            {atkCharge > 0.02 && (
              <circle
                cx="40"
                cy="40"
                r="35"
                fill="none"
                stroke={atkRingColor}
                strokeWidth="5"
                strokeDasharray={220}
                strokeDashoffset={220 * (1 - atkCharge)}
                strokeLinecap="round"
              />
            )}
          </svg>
          <span className="text-sm font-black leading-none">{isPhrolova && notesFull ? '重击' : isZani && hud.zaniBerserkSec > 0 ? '大剑' : '普攻'}</span>
          <span className="mt-0.5 text-[9px] font-black opacity-80">
            {isPhoebe ? (prayerFull ? '长按赦罪' : '长按星辉') : isPhrolova ? (notesFull ? '谱曲终末' : '长按蓄力') : isZani ? (hud.zaniBerserkSec > 0 ? '烈焰三连' : '重盾蓄力') : '星芒聚怪'}
          </span>
        </button>

        {/* 2. Dodge / Phoebe Glide / Shorekeeper Butterfly Glide (Left of Attack, 54x54) */}
        <button
          type="button"
          onPointerDown={onDodgeDown}
          onPointerUp={onDodgeUp}
          onPointerCancel={onDodgeUp}
          className={`pointer-events-auto storybook-btn absolute bottom-1 right-[84px] flex h-[54px] w-[54px] flex-col items-center justify-center overflow-hidden rounded-full ${
            activeGliding ? (isShorekeeper ? 'bg-[#bae6fd] ring-2 ring-[#0284c7]' : 'bg-[#fef08a] ring-2 ring-[#ca8a04]') : 'bg-[#dcfce7]/95'
          }`}
          style={{ touchAction: 'none' }}
        >
          {(isPhoebe || isShorekeeper) && (activeGliding || activeStamina < 99) && (
            <svg className="pointer-events-none absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 60 60">
              <circle
                cx="30"
                cy="30"
                r="26"
                fill="none"
                stroke={staminaRatio > 0.25 ? (isShorekeeper ? '#38bdf8' : '#eab308') : '#ef4444'}
                strokeWidth="4"
                strokeDasharray={163}
                strokeDashoffset={163 * (1 - staminaRatio)}
              />
            </svg>
          )}
          <span className="text-[11px] font-black leading-none text-[#14532d]">{isPhoebe ? '闪/滑' : isShorekeeper ? '闪/蝶' : '闪避'}</span>
          {hud.dodgeCooldownSec > 0.05 && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/50 font-mono text-[11px] font-black text-white">
              {hud.dodgeCooldownSec.toFixed(1)}
            </span>
          )}
        </button>

        {/* 3. Parry (Space) — pulses & enlarges when yellow-white ring flashes! */}
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); input.triggerParry(); }}
          className={`pointer-events-auto storybook-btn absolute bottom-[10px] right-[148px] flex h-[56px] w-[56px] flex-col items-center justify-center rounded-full transition-transform ${
            hud.hasParryThreatNear
              ? 'scale-115 animate-pulse bg-[#fde047] ring-4 ring-white'
              : 'bg-[#fef08a]/90'
          }`}
          style={{ touchAction: 'none' }}
        >
          <span className="text-xs font-black leading-none text-ink">弹反</span>
          <span className="mt-0.5 text-[8px] font-black text-[#92400e]">{hud.hasParryThreatNear ? '按!' : '逆势'}</span>
        </button>

        {/* 4. E Skill (Tap / Hold Confession / Requiem / Zani Blaze / Shorekeeper Butterflies, 54x54) */}
        <button
          type="button"
          onPointerDown={onSkillDown}
          onPointerUp={onSkillUp}
          onPointerCancel={onSkillUp}
          className={`pointer-events-auto storybook-btn absolute bottom-[68px] right-[88px] flex h-[54px] w-[54px] flex-col items-center justify-center overflow-hidden rounded-full ${
            (isPhrolova && hud.requiemReady) ? 'animate-pulse bg-[#ff2a55] text-white ring-2 ring-[#fde047]' :
            (isPhoebe && prayerFull) ? 'animate-pulse bg-[#7dd3fc] text-ink ring-2 ring-[#0284c7]' :
            isZani ? 'bg-[#fed7aa]/95 text-ink' :
            isShorekeeper ? 'bg-[#bae6fd]/95 text-ink' :
            'bg-[#dbeafe]/95 text-ink'
          }`}
          style={{ touchAction: 'none' }}
        >
          {skillCharge > 0.04 && isPhoebe && (
            <svg className="pointer-events-none absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 60 60">
              <circle cx="30" cy="30" r="26" fill="none" stroke="#0284c7" strokeWidth="4" strokeDasharray={163} strokeDashoffset={163 * (1 - skillCharge)} />
            </svg>
          )}
          <span className="text-[11px] font-black leading-none">E</span>
          <span className="mt-0.5 text-[8px] font-black leading-none">
            {isPhoebe ? (hud.phoebeMirrorActive ? '瞬移' : prayerFull ? '长按告解' : '镜环') : isPhrolova ? (hud.requiemReady ? '安魂斩' : '重世') : isZani ? '引爆' : '星蝶'}
          </span>
          {eCd > 0.05 && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/55 font-mono text-xs font-black text-white">{eCd.toFixed(1)}</span>
          )}
        </button>

        {/* 5. Tactical Skill (RMB: Phoebe Shield / Phrolova Waltz / Zani Hold-Guard Parry / Shorekeeper Lattice, 52x52) */}
        <button
          type="button"
          onPointerDown={onTacticalDown}
          onPointerUp={onTacticalUp}
          onPointerCancel={onTacticalUp}
          className={`pointer-events-auto storybook-btn absolute bottom-[88px] right-[18px] flex h-[52px] w-[52px] flex-col items-center justify-center overflow-hidden rounded-full ${
            (isPhoebe && hud.phoebeShieldActive) || (isZani && hud.zaniGuardActive) ? 'animate-pulse bg-[#fde047] ring-2 ring-[#d97706]' :
            isPhoebe ? 'bg-[#fef9c3]/95' : isZani ? 'bg-[#ffedd5]/95' : isShorekeeper ? 'bg-[#e0f2fe]/95' : 'bg-[#fecdd3]/95'
          }`}
          style={{ touchAction: 'none' }}
        >
          <span className="text-[10px] font-black leading-none text-ink">
            {isPhoebe ? (hud.phoebeShieldActive ? '引爆' : '光盾') : isPhrolova ? '华尔兹' : isZani ? (hud.zaniGuardActive ? '举盾!' : '盾反') : '星盾'}
          </span>
          <span className="mt-0.5 text-[8px] font-bold text-ink-soft">{isZani ? '长按' : '战术'}</span>
          {rmbCd > 0.05 && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/55 font-mono text-xs font-black text-white">{rmbCd.toFixed(1)}</span>
          )}
        </button>

        {/* 6. Q Main Echo Skill (50x50, upper-left arc) */}
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); input.triggerEcho(); }}
          className={`pointer-events-auto storybook-btn absolute bottom-[126px] right-[122px] flex h-[50px] w-[50px] flex-col items-center justify-center overflow-hidden rounded-full ${
            hud.phrolovaMaestroActive ? 'animate-pulse bg-[#e9d5ff] ring-2 ring-[#ff2a55]' : 'bg-[#f3e8ff]/95'
          }`}
          style={{ touchAction: 'none' }}
        >
          {mainEcho && <img src={getEchoUrl(mainEcho.id)} alt="" className="pointer-events-none h-8 w-8 object-contain" />}
          <span className="absolute bottom-0.5 text-[8px] font-black text-ink">
            {hud.phrolovaMaestroActive ? '追击' : (mainEcho ? ECHO_DEFS[mainEcho.id].cost + 'C' : 'Q')}
          </span>
          {hud.echoSkillCd > 0.05 && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/55 font-mono text-xs font-black text-white">{hud.echoSkillCd.toFixed(0)}</span>
          )}
        </button>

        {/* 7. R Liberation (52x52, top-right arc) */}
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); input.triggerLiberation(); }}
          className={`pointer-events-auto storybook-btn absolute bottom-[148px] right-[52px] flex h-[52px] w-[52px] flex-col items-center justify-center overflow-hidden rounded-full ${
            (isPhrolova && hud.phrolovaTuned && !hud.phrolovaMaestroActive) || (isZani && hud.zaniBlaze >= 60)
              ? 'animate-pulse bg-[#fb7185] text-white ring-2 ring-[#fde047]'
              : isShorekeeper
                ? 'bg-[#e0f2fe]/95 text-[#0369a1]'
                : 'bg-[#ffe4e6]/95 text-phrolova'
          }`}
          style={{ touchAction: 'none' }}
        >
          <span className="text-[11px] font-black leading-none">R</span>
          <span className="mt-0.5 text-[8px] font-black leading-none">
            {isPhoebe ? '誓愿' : isPhrolova ? (hud.phrolovaMaestroActive ? '谢幕' : '赫卡忒') : isZani ? '烈焰剑' : '星域'}
          </span>
          {rCd > 0.05 && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/55 font-mono text-xs font-black text-white">{rCd.toFixed(0)}</span>
          )}
        </button>
      </div>
    </div>
  );
};
