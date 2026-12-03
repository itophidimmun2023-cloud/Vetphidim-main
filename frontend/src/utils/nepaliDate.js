import NepaliDate from 'nepali-date-converter';

export const MIN_BS_YEAR = 2000;
export const MAX_BS_YEAR = 2090;

const getKathmanduDateParts = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kathmandu',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value: partValue }) => [type, partValue]));

  return {
    year: Number(values.year),
    month: Number(values.month),
    date: Number(values.day),
  };
};

export const adDateToBs = (value) => {
  const parts = getKathmanduDateParts(value);
  if (!parts) return null;

  try {
    return NepaliDate.fromAD(new Date(parts.year, parts.month - 1, parts.date));
  } catch {
    return null;
  }
};

export const bsDateToAd = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
  if (!match) return null;

  const [, yearText, monthText, dateText] = match;
  const year = Number(yearText);
  const month = Number(monthText) - 1;
  const date = Number(dateText);
  if (year < MIN_BS_YEAR || year > MAX_BS_YEAR || month < 0 || month > 11 || date < 1) {
    return null;
  }

  try {
    const nepaliDate = new NepaliDate(year, month, date);
    const bs = nepaliDate.getBS();
    if (bs.year !== year || bs.month !== month || bs.date !== date) return null;

    const ad = nepaliDate.getAD();
    return `${ad.year}-${String(ad.month + 1).padStart(2, '0')}-${String(ad.date).padStart(2, '0')}`;
  } catch {
    return null;
  }
};

export const getBsMonthDays = (year, month) => {
  for (let date = 1; date <= 33; date += 1) {
    try {
      const bs = new NepaliDate(year, month, date).getBS();
      if (bs.year !== year || bs.month !== month) return date - 1;
    } catch {
      return date - 1;
    }
  }
  return 32;
};

export const getBsMonthWeekdayOffset = (year, month) => {
  const ad = new NepaliDate(year, month, 1).getAD();
  return new Date(ad.year, ad.month, ad.date).getDay();
};

export const formatBsMonthTitle = (year, month) =>
  new NepaliDate(year, month, 1).format('MMMM YYYY', 'np');

export const toNepaliDigits = (value) =>
  String(value).replace(/\d/g, (digit) => '०१२३४५६७८९'[Number(digit)]);

export const getCurrentBsDate = () => {
  const bs = NepaliDate.now().getBS();
  return { year: bs.year, month: bs.month, date: bs.date };
};

export const getTodayAdDate = () => {
  const parts = getKathmanduDateParts(new Date());
  if (!parts) return '';
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.date).padStart(2, '0')}`;
};

export const formatBsDate = (value, format = 'YYYY/MM/DD') =>
  adDateToBs(value)?.format(format, 'np') || '';
