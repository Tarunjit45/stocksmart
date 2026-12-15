const IST_TIMEZONE = 'Asia/Kolkata';
const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Formats a Date into an IST calendar date string YYYY-MM-DD.
 * @param {Date} [date]
 * @returns {string}
 */
function getIstDateString(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

/**
 * Formats a Date for human display in IST (e.g., "9 December 2026").
 * @param {Date|string} date
 * @returns {string}
 */
function formatIstDate(date) {
  const d = date instanceof Date ? date : new Date(date);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
}

/**
 * Formats a Date with date and time in IST.
 * @param {Date|string} date
 * @returns {string}
 */
function formatIstDateTime(date) {
  const d = date instanceof Date ? date : new Date(date);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

/**
 * Converts a YYYY-MM-DD IST calendar date into the UTC start-of-day Date.
 * @param {string} dateStr
 * @returns {Date}
 */
function istStartOfDay(dateStr) {
  if (!DATE_ONLY_REGEX.test(dateStr)) {
    throw new Error('Date must be in YYYY-MM-DD format');
  }
  const d = new Date(`${dateStr}T00:00:00.000+05:30`);
  if (Number.isNaN(d.getTime())) {
    throw new Error(`Invalid date: ${dateStr}`);
  }
  return d;
}

/**
 * Converts a YYYY-MM-DD IST calendar date into the UTC end-of-day Date (inclusive).
 * @param {string} dateStr
 * @returns {Date}
 */
function istEndOfDay(dateStr) {
  if (!DATE_ONLY_REGEX.test(dateStr)) {
    throw new Error('Date must be in YYYY-MM-DD format');
  }
  const d = new Date(`${dateStr}T23:59:59.999+05:30`);
  if (Number.isNaN(d.getTime())) {
    throw new Error(`Invalid date: ${dateStr}`);
  }
  return d;
}

/**
 * Parses inclusive IST date boundaries for ?from=&to= filters.
 * Supports YYYY-MM-DD (treated as IST calendar dates) or full ISO strings.
 * @param {string} [from]
 * @param {string} [to]
 * @returns {{ startDate?: Date, endDate?: Date }}
 */
function parseIstRange(from, to) {
  const result = {};
  if (from && String(from).trim() !== '') {
    const f = String(from).trim();
    if (DATE_ONLY_REGEX.test(f)) {
      result.startDate = istStartOfDay(f);
    } else {
      const parsed = new Date(f);
      if (Number.isNaN(parsed.getTime())) {
        throw new Error('Invalid "from" date');
      }
      result.startDate = parsed;
    }
  }

  if (to && String(to).trim() !== '') {
    const t = String(to).trim();
    if (DATE_ONLY_REGEX.test(t)) {
      result.endDate = istEndOfDay(t);
    } else {
      const parsed = new Date(t);
      if (Number.isNaN(parsed.getTime())) {
        throw new Error('Invalid "to" date');
      }
      result.endDate = parsed;
    }
  }

  if (result.startDate && result.endDate && result.startDate > result.endDate) {
    throw new Error('"from" date cannot be after "to" date');
  }

  return result;
}

/**
 * Returns the exact UTC [start, end] window covering the last 7 IST calendar days
 * (today in IST + previous 6 IST calendar days).
 * @param {Date} [now]
 * @returns {{ start: Date, end: Date, startIstDate: string, endIstDate: string }}
 */
function getLast7IstDaysWindow(now = new Date()) {
  const todayIst = getIstDateString(now);
  const [y, m, d] = todayIst.split('-').map(Number);
  const sixDaysAgoUtc = new Date(Date.UTC(y, m - 1, d - 6));
  const startIstDate = sixDaysAgoUtc.toISOString().slice(0, 10);

  return {
    start: istStartOfDay(startIstDate),
    end: istEndOfDay(todayIst),
    startIstDate,
    endIstDate: todayIst,
  };
}

module.exports = {
  IST_TIMEZONE,
  getIstDateString,
  formatIstDate,
  formatIstDateTime,
  istStartOfDay,
  istEndOfDay,
  parseIstRange,
  getLast7IstDaysWindow,
};
