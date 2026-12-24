// YYYY-MM-DD in the user's own time zone. toISOString() would give the UTC date, a day behind in India until 5:30 am.
export const localDate = (date = new Date()) => date.toLocaleDateString('en-CA')
