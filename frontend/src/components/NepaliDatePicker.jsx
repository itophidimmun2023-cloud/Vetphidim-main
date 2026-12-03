import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import {
  adDateToBs,
  bsDateToAd,
  formatBsMonthTitle,
  formatBsDate,
  getBsMonthDays,
  getBsMonthWeekdayOffset,
  getCurrentBsDate,
  MAX_BS_YEAR,
  MIN_BS_YEAR,
  toNepaliDigits,
} from '../utils/nepaliDate.js';

const WEEKDAYS = ['आइतबार', 'सोमबार', 'मङ्गलबार', 'बुधबार', 'बिहीबार', 'शुक्रबार', 'शनिबार'];

const shiftMonth = (year, month, amount) => {
  const monthNumber = year * 12 + month + amount;
  return { year: Math.floor(monthNumber / 12), month: monthNumber % 12 };
};

export default function NepaliDatePicker({
  value = '',
  onChange,
  required = false,
  disabled = false,
  name,
  className = '',
  ariaLabel = 'Select Nepali date',
}) {
  const [open, setOpen] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(getCurrentBsDate);
  const monthDays = getBsMonthDays(visibleMonth.year, visibleMonth.month);
  const weekdayOffset = getBsMonthWeekdayOffset(visibleMonth.year, visibleMonth.month);
  const cells = [
    ...Array.from({ length: weekdayOffset }, () => null),
    ...Array.from({ length: monthDays }, (_, index) => index + 1),
  ];
  const monthTitle = formatBsMonthTitle(visibleMonth.year, visibleMonth.month);
  const previousMonth = shiftMonth(visibleMonth.year, visibleMonth.month, -1);
  const nextMonth = shiftMonth(visibleMonth.year, visibleMonth.month, 1);
  const canGoPrevious = previousMonth.year >= MIN_BS_YEAR;
  const canGoNext = nextMonth.year <= MAX_BS_YEAR;

  const openCalendar = () => {
    const selected = value ? adDateToBs(value)?.getBS() : null;
    const today = getCurrentBsDate();
    setVisibleMonth(
      selected
        ? { year: selected.year, month: selected.month }
        : today
    );
    setOpen(true);
  };

  const selectDate = (date) => {
    const adDate = bsDateToAd(
      `${visibleMonth.year}-${String(visibleMonth.month + 1).padStart(2, '0')}-${String(date).padStart(2, '0')}`
    );
    if (!adDate) return;
    onChange(adDate);
    setOpen(false);
  };

  const moveMonth = (amount) => {
    setVisibleMonth((current) => shiftMonth(current.year, current.month, amount));
  };

  return (
    <div className="relative">
      <div className="flex">
        <input
          type="text"
          name={name}
          value={value ? formatBsDate(value) : ''}
          readOnly
          required={required}
          disabled={disabled}
          onClick={openCalendar}
          aria-label={ariaLabel}
          placeholder="वर्ष/महिना/गते (BS)"
          className={`min-w-0 flex-1 px-3 py-2 text-sm border border-slate-300 rounded-l-md bg-white disabled:bg-slate-100 cursor-pointer ${className}`}
        />
        <button
          type="button"
          onClick={openCalendar}
          disabled={disabled}
          aria-label={ariaLabel}
          className="px-3 border border-l-0 border-slate-300 rounded-r-md text-slate-600 hover:bg-slate-50 disabled:bg-slate-100 cursor-pointer"
        >
          <CalendarDays className="w-4 h-4" />
        </button>
      </div>

      {open && (
        <div
          role="dialog"
          aria-label="Nepali BS calendar"
          className="absolute left-0 top-full z-50 mt-1 w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-slate-200 bg-white p-3 shadow-xl"
        >
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => moveMonth(-1)}
              disabled={!canGoPrevious}
              aria-label="Previous BS month"
              className="rounded p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <p className="text-sm font-semibold text-slate-900">{monthTitle}</p>
            <button
              type="button"
              onClick={() => moveMonth(1)}
              disabled={!canGoNext}
              aria-label="Next BS month"
              className="rounded p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1">
            {WEEKDAYS.map((day) => (
              <span key={day} className="py-1 text-center text-[10px] font-medium text-slate-500">
                {day}
              </span>
            ))}
            {cells.map((date, index) =>
              date ? (
                <button
                  key={date}
                  type="button"
                  onClick={() => selectDate(date)}
                  className="rounded py-1.5 text-sm text-slate-700 hover:bg-green-100 focus:bg-green-100 cursor-pointer"
                >
                  {toNepaliDigits(date)}
                </button>
              ) : (
                <span key={`empty-${index}`} />
              )
            )}
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2">
            {!required && value ? (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
                className="text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                मिति हटाउनुहोस्
              </button>
            ) : (
              <span className="text-[10px] text-slate-400">BS २०००–२०९०</span>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs font-medium text-green-700 hover:text-green-900 cursor-pointer"
            >
              बन्द गर्नुहोस्
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
