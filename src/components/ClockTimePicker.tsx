import React, { useEffect, useRef, useState } from 'react';
import { Clock, Keyboard } from 'lucide-react';
import {
  angleToHour12,
  angleToMinute,
  coordsToClockwiseDeg,
  formatTime24,
  parseTime24,
  type TimePeriod
} from '../domain/timeUtils';

interface ClockTimePickerProps {
  id: string;
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  error?: string;
}

const DIAL_SIZE = 240;
const DIAL_CENTER = DIAL_SIZE / 2;
const NUMBER_RADIUS = 92;

const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;
const MINUTES_TICKS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55] as const;

function getDialPosition(angleDegFromTop: number, radius = NUMBER_RADIUS): { x: number; y: number } {
  const rad = ((angleDegFromTop - 90) * Math.PI) / 180;
  return {
    x: DIAL_CENTER + radius * Math.cos(rad),
    y: DIAL_CENTER + radius * Math.sin(rad)
  };
}

export const ClockTimePicker: React.FC<ClockTimePickerProps> = ({
  id,
  label,
  value,
  onChange,
  error
}) => {
  const [open, setOpen] = useState(false);
  const [dialMode, setDialMode] = useState<'hour' | 'minute'>('hour');
  const [inputMode, setInputMode] = useState<'clock' | 'keyboard'>('clock');
  const [draftHour, setDraftHour] = useState<number>(9);
  const [draftMinute, setDraftMinute] = useState<number>(0);
  const [draftPeriod, setDraftPeriod] = useState<TimePeriod>('AM');
  const [hourText, setHourText] = useState<string>('9');
  const [minuteText, setMinuteText] = useState<string>('00');
  const [isDragging, setIsDragging] = useState(false);
  const dialRef = useRef<HTMLDivElement | null>(null);

  const openPicker = () => {
    const parsed = parseTime24(value);
    setDraftHour(parsed.hour12);
    setDraftMinute(parsed.minute);
    setDraftPeriod(parsed.period);
    setHourText(String(parsed.hour12));
    setMinuteText(String(parsed.minute).padStart(2, '0'));
    setDialMode('hour');
    setInputMode('clock');
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const applyHour = (nextHour: number, autoAdvance = false) => {
    setDraftHour(nextHour);
    setHourText(String(nextHour));
    if (autoAdvance) {
      setDialMode('minute');
    }
  };

  const applyMinute = (nextMinute: number) => {
    setDraftMinute(nextMinute);
    setMinuteText(String(nextMinute).padStart(2, '0'));
  };

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = dialRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const deg = coordsToClockwiseDeg(clientX - cx, clientY - cy);
    if (dialMode === 'hour') {
      applyHour(angleToHour12(deg), false);
    } else {
      applyMinute(angleToMinute(deg));
    }
  };

  const handleDialPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    setIsDragging(true);
    updateFromPointer(e.clientX, e.clientY);
  };

  const handleDialPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    updateFromPointer(e.clientX, e.clientY);
  };

  const handleDialPointerUp = () => {
    if (!isDragging) return;
    setIsDragging(false);
    if (dialMode === 'hour') {
      setDialMode('minute');
    }
  };

  const handleSetNow = () => {
    const now = new Date();
    const formatted = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const parsed = parseTime24(formatted);
    setDraftHour(parsed.hour12);
    setDraftMinute(parsed.minute);
    setDraftPeriod(parsed.period);
    setHourText(String(parsed.hour12));
    setMinuteText(String(parsed.minute).padStart(2, '0'));
  };

  const handleHourInputChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 2);
    setHourText(digits);
    if (digits === '') return;
    const num = Number(digits);
    if (num >= 13 && num <= 23) {
      setDraftHour(num - 12);
      setDraftPeriod('PM');
    } else if (num === 0) {
      setDraftHour(12);
      setDraftPeriod('AM');
    } else if (num >= 1 && num <= 12) {
      setDraftHour(num);
    }
  };

  const handleMinuteInputChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 2);
    setMinuteText(digits);
    if (digits === '') return;
    const num = Math.min(59, Math.max(0, Number(digits)));
    setDraftMinute(num);
  };

  const handleConfirm = () => {
    const next24 = formatTime24(draftHour, draftMinute, draftPeriod);
    onChange(next24);
    setOpen(false);
  };

  const displayParsed = parseTime24(value);
  const preview24 = formatTime24(draftHour, draftMinute, draftPeriod);
  const activeAngle = dialMode === 'hour' ? (draftHour % 12) * 30 : draftMinute * 6;
  const handTip = getDialPosition(activeAngle, NUMBER_RADIUS);
  const isExactFiveMinute = draftMinute % 5 === 0;

  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-[#787774] mb-1">
        {label}
      </label>
      <button
        id={id}
        type="button"
        onClick={openPicker}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="notion-input w-full text-xs px-2.5 py-2 flex items-center justify-between gap-1.5 text-left"
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <span className="font-medium text-[#37352F] tabular-nums">{value || '09:00'}</span>
          <span className="text-[10px] text-[#9B9A97] shrink-0">
            {displayParsed.period === 'AM' ? '上午' : '下午'}
          </span>
        </span>
        <Clock className="w-3.5 h-3.5 text-[#787774] shrink-0" strokeWidth={1.6} />
      </button>
      {error && <p className="text-xs text-[#EB5757] mt-1">{error}</p>}

      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/25 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`選擇${label.replace(/\s*\*\s*$/, '')}`}
            className="w-full max-w-[328px] bg-white rounded-xl shadow-[0_8px_32px_rgba(15,15,15,0.14)] border border-[#E9E9E7] p-5 space-y-5 select-none"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#EDEDEB] pb-2.5">
              <span className="text-[11px] font-medium tracking-wider text-[#9B9A97] uppercase">
                選擇{label.replace(/\s*\*\s*$/, '')}
              </span>
              <span className="text-[11px] font-mono text-[#787774] bg-[#F7F7F5] px-2 py-0.5 rounded tabular-nums">
                24H · {preview24}
              </span>
            </div>

            {/* Digital Display + AM/PM */}
            {inputMode === 'clock' ? (
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  aria-label="切換選擇小時"
                  onClick={() => setDialMode('hour')}
                  className={`w-[88px] h-[68px] rounded-lg text-3xl font-semibold tabular-nums flex items-center justify-center transition ${
                    dialMode === 'hour'
                      ? 'bg-[#2383E2]/10 text-[#2383E2] ring-1 ring-[#2383E2]'
                      : 'bg-[#F7F7F5] text-[#37352F] hover:bg-[#EFEFED]'
                  }`}
                >
                  {draftHour}
                </button>
                <span className="text-2xl font-semibold text-[#9B9A97] px-0.5">:</span>
                <button
                  type="button"
                  aria-label="切換選擇分鐘"
                  onClick={() => setDialMode('minute')}
                  className={`w-[88px] h-[68px] rounded-lg text-3xl font-semibold tabular-nums flex items-center justify-center transition ${
                    dialMode === 'minute'
                      ? 'bg-[#2383E2]/10 text-[#2383E2] ring-1 ring-[#2383E2]'
                      : 'bg-[#F7F7F5] text-[#37352F] hover:bg-[#EFEFED]'
                  }`}
                >
                  {String(draftMinute).padStart(2, '0')}
                </button>

                {/* Stacked AM / PM */}
                <div className="flex flex-col border border-[#E9E9E7] rounded-lg overflow-hidden ml-1">
                  <button
                    type="button"
                    aria-pressed={draftPeriod === 'AM'}
                    onClick={() => setDraftPeriod('AM')}
                    className={`px-3 h-[33px] text-xs font-medium transition ${
                      draftPeriod === 'AM'
                        ? 'bg-[#37352F] text-white'
                        : 'bg-white text-[#787774] hover:bg-[#F7F7F5]'
                    }`}
                  >
                    AM
                  </button>
                  <div className="h-px bg-[#E9E9E7]" />
                  <button
                    type="button"
                    aria-pressed={draftPeriod === 'PM'}
                    onClick={() => setDraftPeriod('PM')}
                    className={`px-3 h-[33px] text-xs font-medium transition ${
                      draftPeriod === 'PM'
                        ? 'bg-[#37352F] text-white'
                        : 'bg-white text-[#787774] hover:bg-[#F7F7F5]'
                    }`}
                  >
                    PM
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2 py-2">
                <div className="flex items-start justify-center gap-2">
                  <div className="flex flex-col items-center gap-1">
                    <input
                      type="text"
                      inputMode="numeric"
                      aria-label="輸入小時"
                      value={hourText}
                      onChange={(e) => handleHourInputChange(e.target.value)}
                      onBlur={() => setHourText(String(draftHour))}
                      className="notion-input w-[84px] h-[64px] text-center text-3xl font-semibold tabular-nums"
                    />
                    <span className="text-[11px] text-[#9B9A97]">時 (1-12)</span>
                  </div>
                  <span className="text-2xl font-semibold text-[#9B9A97] pt-3.5">:</span>
                  <div className="flex flex-col items-center gap-1">
                    <input
                      type="text"
                      inputMode="numeric"
                      aria-label="輸入分鐘"
                      value={minuteText}
                      onChange={(e) => handleMinuteInputChange(e.target.value)}
                      onBlur={() => setMinuteText(String(draftMinute).padStart(2, '0'))}
                      className="notion-input w-[84px] h-[64px] text-center text-3xl font-semibold tabular-nums"
                    />
                    <span className="text-[11px] text-[#9B9A97]">分 (00-59)</span>
                  </div>
                  <div className="flex flex-col border border-[#E9E9E7] rounded-lg overflow-hidden ml-1">
                    <button
                      type="button"
                      aria-pressed={draftPeriod === 'AM'}
                      onClick={() => setDraftPeriod('AM')}
                      className={`px-3 h-[31px] text-xs font-medium transition ${
                        draftPeriod === 'AM'
                          ? 'bg-[#37352F] text-white'
                          : 'bg-white text-[#787774] hover:bg-[#F7F7F5]'
                      }`}
                    >
                      AM
                    </button>
                    <div className="h-px bg-[#E9E9E7]" />
                    <button
                      type="button"
                      aria-pressed={draftPeriod === 'PM'}
                      onClick={() => setDraftPeriod('PM')}
                      className={`px-3 h-[31px] text-xs font-medium transition ${
                        draftPeriod === 'PM'
                          ? 'bg-[#37352F] text-white'
                          : 'bg-white text-[#787774] hover:bg-[#F7F7F5]'
                      }`}
                    >
                      PM
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-center text-[#9B9A97]">
                  亦支援直接輸入 24 小時制（例如輸入 19 會自動切為 7 PM）
                </p>
              </div>
            )}

            {/* Circular Analog Clock Face */}
            {inputMode === 'clock' && (
              <div className="flex flex-col items-center gap-2">
                <div
                  ref={dialRef}
                  data-testid="clock-dial"
                  onPointerDown={handleDialPointerDown}
                  onPointerMove={handleDialPointerMove}
                  onPointerUp={handleDialPointerUp}
                  onPointerCancel={() => setIsDragging(false)}
                  style={{ width: DIAL_SIZE, height: DIAL_SIZE }}
                  className="relative rounded-full bg-[#F7F7F5] border border-[#EDEDEB] touch-none cursor-pointer"
                >
                  <svg
                    width={DIAL_SIZE}
                    height={DIAL_SIZE}
                    viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}
                    className="absolute inset-0 pointer-events-none"
                    aria-hidden="true"
                  >
                    <line
                      x1={DIAL_CENTER}
                      y1={DIAL_CENTER}
                      x2={handTip.x}
                      y2={handTip.y}
                      stroke="var(--picker-accent, #2383E2)"
                      strokeWidth="1.8"
                    />
                    <circle cx={DIAL_CENTER} cy={DIAL_CENTER} r="3.5" fill="var(--picker-accent, #2383E2)" />
                    <circle cx={handTip.x} cy={handTip.y} r="17" fill="var(--picker-accent, #2383E2)" />
                    {dialMode === 'minute' && !isExactFiveMinute && (
                      <circle cx={handTip.x} cy={handTip.y} r="2.8" fill="#ffffff" />
                    )}
                  </svg>

                  {dialMode === 'hour'
                    ? HOURS_12.map((h) => {
                        const pos = getDialPosition((h % 12) * 30);
                        const active = draftHour === h;
                        return (
                          <button
                            key={h}
                            type="button"
                            aria-label={`${h} 時`}
                            onClick={() => applyHour(h, true)}
                            style={{
                              left: pos.x - 18,
                              top: pos.y - 18
                            }}
                            className={`absolute w-9 h-9 rounded-full text-sm font-medium tabular-nums flex items-center justify-center transition ${
                              active
                                ? 'text-white font-semibold'
                                : 'text-[#37352F] hover:bg-[#EFEFED]'
                            }`}
                          >
                            {h}
                          </button>
                        );
                      })
                    : MINUTES_TICKS.map((m) => {
                        const pos = getDialPosition(m * 6);
                        const active = draftMinute === m;
                        return (
                          <button
                            key={m}
                            type="button"
                            aria-label={`${String(m).padStart(2, '0')} 分`}
                            onClick={() => applyMinute(m)}
                            style={{
                              left: pos.x - 18,
                              top: pos.y - 18
                            }}
                            className={`absolute w-9 h-9 rounded-full text-sm font-medium tabular-nums flex items-center justify-center transition ${
                              active
                                ? 'text-white font-semibold'
                                : 'text-[#37352F] hover:bg-[#EFEFED]'
                            }`}
                          >
                            {String(m).padStart(2, '0')}
                          </button>
                        );
                      })}
                </div>

                {dialMode === 'minute' && (
                  <div className="flex items-center gap-2 text-[11px] text-[#787774]">
                    <button
                      type="button"
                      onClick={() => applyMinute((draftMinute + 59) % 60)}
                      className="px-2 py-0.5 rounded border border-[#E9E9E7] bg-white hover:bg-[#EFEFED] text-[#37352F]"
                    >
                      -1 分
                    </button>
                    <span>拖曳指針或微調精確分鐘</span>
                    <button
                      type="button"
                      onClick={() => applyMinute((draftMinute + 1) % 60)}
                      className="px-2 py-0.5 rounded border border-[#E9E9E7] bg-white hover:bg-[#EFEFED] text-[#37352F]"
                    >
                      +1 分
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Footer Controls */}
            <div className="flex items-center justify-between pt-2 border-t border-[#EDEDEB]">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label={inputMode === 'clock' ? '切換為鍵盤輸入' : '切換為時鐘圓盤'}
                  title={inputMode === 'clock' ? '切換為鍵盤輸入' : '切換為時鐘圓盤'}
                  onClick={() => setInputMode((prev) => (prev === 'clock' ? 'keyboard' : 'clock'))}
                  className="p-1.5 rounded-md text-[#787774] hover:bg-[#EFEFED] hover:text-[#37352F] transition"
                >
                  {inputMode === 'clock' ? <Keyboard className="w-4 h-4" strokeWidth={1.6} /> : <Clock className="w-4 h-4" strokeWidth={1.6} />}
                </button>
                <button
                  type="button"
                  onClick={handleSetNow}
                  className="text-xs px-2 py-1 rounded-md text-[#787774] hover:bg-[#EFEFED] hover:text-[#37352F] transition"
                >
                  現在
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="text-xs font-medium px-3 py-1.5 rounded-md text-[#787774] hover:bg-[#EFEFED] hover:text-[#37352F] transition"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  className="text-xs font-medium px-3.5 py-1.5 rounded-md bg-[#2383E2] text-white hover:bg-[#1B6EC2] transition"
                >
                  確定
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
