import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, Keyboard } from 'lucide-react';
import {
  buildCalendarCells,
  formatDateYmd,
  getDaysInMonth,
  getTodayYmd,
  getWeekdayZh,
  isValidDateYmd,
  parseDateYmd,
  shiftMonth
} from '../domain/dateUtils';

interface CalendarDatePickerProps {
  id: string;
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  error?: string;
}

const WEEKDAY_HEADERS = ['日', '一', '二', '三', '四', '五', '六'] as const;

export const CalendarDatePicker: React.FC<CalendarDatePickerProps> = ({
  id,
  label,
  value,
  onChange,
  error
}) => {
  const [open, setOpen] = useState(false);
  const [inputMode, setInputMode] = useState<'calendar' | 'keyboard'>('calendar');
  const [showYearGrid, setShowYearGrid] = useState(false);

  const initial = parseDateYmd(value);
  const [viewYear, setViewYear] = useState<number>(initial.year);
  const [viewMonth, setViewMonth] = useState<number>(initial.month);
  const [draftYear, setDraftYear] = useState<number>(initial.year);
  const [draftMonth, setDraftMonth] = useState<number>(initial.month);
  const [draftDay, setDraftDay] = useState<number>(initial.day);
  const [kbText, setKbText] = useState<string>(value || getTodayYmd());
  const [kbError, setKbError] = useState<string>('');

  const openPicker = () => {
    const parsed = parseDateYmd(value);
    setViewYear(parsed.year);
    setViewMonth(parsed.month);
    setDraftYear(parsed.year);
    setDraftMonth(parsed.month);
    setDraftDay(parsed.day);
    setKbText(formatDateYmd(parsed.year, parsed.month, parsed.day));
    setKbError('');
    setInputMode('calendar');
    setShowYearGrid(false);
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

  const todayYmd = getTodayYmd();
  const displayParsed = parseDateYmd(value);
  const displayWeekday = getWeekdayZh(displayParsed.year, displayParsed.month, displayParsed.day);
  const draftWeekday = getWeekdayZh(draftYear, draftMonth, draftDay);
  const draftYmd = formatDateYmd(draftYear, draftMonth, draftDay);

  const cells = useMemo(() => buildCalendarCells(viewYear, viewMonth), [viewYear, viewMonth]);

  const yearOptions = useMemo(() => {
    const center = viewYear;
    const list: number[] = [];
    for (let y = center - 5; y <= center + 6; y++) {
      list.push(y);
    }
    return list;
  }, [viewYear]);

  const handleSelectDay = (day: number) => {
    setDraftYear(viewYear);
    setDraftMonth(viewMonth);
    setDraftDay(day);
    setKbText(formatDateYmd(viewYear, viewMonth, day));
    setKbError('');
  };

  const handleSelectYear = (year: number) => {
    setViewYear(year);
    const clampedDay = Math.min(draftDay, getDaysInMonth(year, draftMonth));
    setDraftYear(year);
    setDraftDay(clampedDay);
    setKbText(formatDateYmd(year, draftMonth, clampedDay));
    setShowYearGrid(false);
  };

  const handleJumpToday = () => {
    const parsed = parseDateYmd(getTodayYmd());
    setViewYear(parsed.year);
    setViewMonth(parsed.month);
    setDraftYear(parsed.year);
    setDraftMonth(parsed.month);
    setDraftDay(parsed.day);
    setKbText(formatDateYmd(parsed.year, parsed.month, parsed.day));
    setKbError('');
    setShowYearGrid(false);
  };

  const handleKbChange = (raw: string) => {
    setKbText(raw);
    if (isValidDateYmd(raw)) {
      const parsed = parseDateYmd(raw);
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
      setDraftYear(parsed.year);
      setDraftMonth(parsed.month);
      setDraftDay(parsed.day);
      setKbError('');
    } else {
      setKbError('請輸入有效日期格式 YYYY-MM-DD');
    }
  };

  const handleConfirm = () => {
    if (inputMode === 'keyboard') {
      if (!isValidDateYmd(kbText)) {
        setKbError('請輸入有效日期格式 YYYY-MM-DD（例：2026-12-19）');
        return;
      }
      onChange(kbText.trim());
      setOpen(false);
      return;
    }
    onChange(draftYmd);
    setOpen(false);
  };

  const cleanTitle = label.replace(/\s*\*\s*$/, '');

  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-slate-600 mb-1">
        {label}
      </label>
      <button
        id={id}
        type="button"
        onClick={openPicker}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 flex items-center justify-between gap-1 hover:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition text-left"
      >
        <span className="flex items-center gap-1 min-w-0">
          <span className="font-semibold text-slate-900 tabular-nums truncate">
            {value || todayYmd}
          </span>
          <span className="text-[10px] text-slate-500 shrink-0">({displayWeekday})</span>
        </span>
        <Calendar className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
      </button>
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}

      {open && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`選擇${cleanTitle}`}
            className="w-full max-w-[328px] bg-white rounded-3xl shadow-2xl border border-slate-200 p-5 space-y-4 select-none"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header matching Material Design Date Picker */}
            <div className="space-y-1.5 border-b border-slate-200 pb-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  選擇{cleanTitle}
                </span>
                <button
                  type="button"
                  aria-label={inputMode === 'calendar' ? '切換為鍵盤輸入日期' : '切換為月曆選擇'}
                  title={inputMode === 'calendar' ? '切換為鍵盤輸入日期' : '切換為月曆選擇'}
                  onClick={() => {
                    setInputMode((prev) => (prev === 'calendar' ? 'keyboard' : 'calendar'));
                    setKbText(draftYmd);
                    setKbError('');
                  }}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 transition"
                >
                  {inputMode === 'calendar' ? (
                    <Keyboard className="w-4 h-4" />
                  ) : (
                    <Calendar className="w-4 h-4" />
                  )}
                </button>
              </div>
              <div className="text-xl font-bold text-slate-900 tracking-tight tabular-nums">
                {draftYear} 年 {draftMonth} 月 {draftDay} 日
                <span className="text-sm font-medium text-indigo-600 ml-1.5">週{draftWeekday}</span>
              </div>
            </div>

            {inputMode === 'calendar' ? (
              <div className="space-y-3">
                {/* Month / Year Controls */}
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    aria-label="切換選擇年份"
                    onClick={() => setShowYearGrid((prev) => !prev)}
                    className="text-xs font-semibold text-slate-800 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 inline-flex items-center gap-1 transition"
                  >
                    <span className="tabular-nums">
                      {viewYear} 年 {viewMonth} 月
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-slate-500 transition-transform ${showYearGrid ? 'rotate-180' : ''}`}
                    />
                  </button>

                  {!showYearGrid && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="上個月"
                        onClick={() => {
                          const next = shiftMonth(viewYear, viewMonth, -1);
                          setViewYear(next.year);
                          setViewMonth(next.month);
                        }}
                        className="p-1.5 rounded-full text-slate-600 hover:bg-slate-100 transition"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="下個月"
                        onClick={() => {
                          const next = shiftMonth(viewYear, viewMonth, 1);
                          setViewYear(next.year);
                          setViewMonth(next.month);
                        }}
                        className="p-1.5 rounded-full text-slate-600 hover:bg-slate-100 transition"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {showYearGrid ? (
                  /* Year Grid View */
                  <div className="grid grid-cols-3 gap-2 py-2" aria-label="年份選擇網格">
                    {yearOptions.map((y) => {
                      const active = y === draftYear;
                      return (
                        <button
                          key={y}
                          type="button"
                          onClick={() => handleSelectYear(y)}
                          className={`py-2 rounded-full text-xs font-semibold tabular-nums transition ${
                            active
                              ? 'bg-indigo-600 text-white shadow-xs'
                              : 'text-slate-700 hover:bg-indigo-50'
                          }`}
                        >
                          {y} 年
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  /* Calendar Grid View */
                  <div className="space-y-1.5">
                    <div className="grid grid-cols-7 text-center text-[11px] font-medium text-slate-400">
                      {WEEKDAY_HEADERS.map((w) => (
                        <div key={w} className="py-1">
                          {w}
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-7 gap-y-1 text-center">
                      {cells.map((day, idx) => {
                        if (day === null) {
                          return <div key={`empty_${idx}`} className="h-9" />;
                        }
                        const cellYmd = formatDateYmd(viewYear, viewMonth, day);
                        const isSelected = cellYmd === draftYmd;
                        const isToday = cellYmd === todayYmd;
                        return (
                          <button
                            key={cellYmd}
                            type="button"
                            aria-label={`${viewYear} 年 ${viewMonth} 月 ${day} 日`}
                            aria-pressed={isSelected}
                            onClick={() => handleSelectDay(day)}
                            className={`w-9 h-9 mx-auto rounded-full text-xs tabular-nums flex items-center justify-center transition ${
                              isSelected
                                ? 'bg-indigo-600 text-white font-semibold shadow-xs'
                                : isToday
                                  ? 'ring-1 ring-indigo-500 text-indigo-700 font-semibold hover:bg-indigo-50'
                                  : 'text-slate-700 hover:bg-indigo-50'
                            }`}
                          >
                            {day}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Keyboard Date Input Mode */
              <div className="space-y-2 py-3">
                <label htmlFor={`${id}-kb-input`} className="block text-xs font-medium text-slate-600">
                  輸入日期（YYYY-MM-DD）
                </label>
                <input
                  id={`${id}-kb-input`}
                  type="text"
                  aria-label="輸入日期"
                  value={kbText}
                  onChange={(e) => handleKbChange(e.target.value)}
                  placeholder="2026-12-19"
                  className="w-full rounded-xl bg-indigo-50 border-2 border-indigo-400 px-3.5 py-2.5 text-base font-semibold text-indigo-900 tabular-nums focus:outline-none"
                />
                {kbError ? (
                  <p className="text-xs text-red-600">{kbError}</p>
                ) : (
                  <p className="text-[11px] text-slate-400">例如：2026-12-19</p>
                )}
              </div>
            )}

            {/* Footer Controls matching ClockTimePicker */}
            <div className="flex items-center justify-between pt-1 border-t border-slate-100">
              <button
                type="button"
                onClick={handleJumpToday}
                className="text-xs px-2.5 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition"
              >
                今天
              </button>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="text-xs font-semibold px-3 py-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 transition"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  className="text-xs font-semibold px-3.5 py-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 transition"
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
