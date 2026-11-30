// Month names for pickers, written out rather than asked of Intl: Node and browsers spell some differently, which
// would break hydration
const MONTHS = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  ru: ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"],
};

const LONG = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  ru: MONTHS.ru,
};

export const longMonthNames = (locale: string) => (locale === "ru" ? LONG.ru : LONG.en);
export const monthNames = (locale: string) => (locale === "ru" ? MONTHS.ru : MONTHS.en);
