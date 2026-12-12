export const DEMO_NOW = '2026-12-09T09:00:00+05:30';
export const TIMEZONE = 'Asia/Kolkata';
const dayMs = 86400000;
const offset = 330 * 60000;

export function localDate(instant) {
  return new Date(Date.parse(instant) + offset).toISOString().slice(0, 10);
}

export function seedInterviews(now) {
  const date = localDate(now);
  const midnight = Date.parse(date + 'T00:00:00Z');
  const monday = midnight - ((new Date(midnight).getUTCDay() + 6) % 7) * dayMs;
  function time(day, hour) {
    return new Date(monday + day * dayMs + hour * 3600000 - offset).toISOString();
  }
  function interview(id, candidate, role, round, day, hour, panelists, notes = [], signals = {}) {
    return {
      id: 'i-' + id, candidateId: id, candidate, role, round, startsAt: time(day, hour),
      panelists, status: Date.parse(time(day, hour + 1)) <= Date.parse(now) ? 'completed' : 'scheduled',
      feedback: notes.map(([panelist, text]) => ({panelist, text, at: time(day, hour + 1)})),
      week: day < 0 ? 'previous' : 'current', signals
    };
  }
  const earlier = interview('rohit-last', 'Rohit Bansal', 'Backend SDE-2', 'Technical screen', -4, 11,
    ['Neha Singh'], [['Neha Singh', 'Struggled with concurrency, 2/5.']]);
  earlier.candidateId = 'rohit';
  const interviews = [
    earlier,
    interview('rohit', 'Rohit Bansal', 'Backend SDE-2', 'Technical round', 0, 11, ['Arjun Mehta'],
      [['Arjun Mehta', 'good guy go ahead']]),
    interview('sneha', 'Sneha Kulkarni', 'Frontend SDE-1', 'Technical round', 1, 16, ['Farhan Qureshi'], [],
      {promise: {panelist: 'Farhan Qureshi', at: time(1, 18), dueAt: time(2, 0), quote: 'will send by EOD'}}),
    interview('vikram', 'Vikram Rao', 'Engineering Manager', 'Panel round', 3, 15, ['Deepa Iyer', 'Arjun Mehta'], [],
      {availability: {panelist: 'Arjun Mehta', calendar: 'Free', checkedSlot: time(3, 15), quote: 'I am on leave Thursday and Friday.', start: time(3, 0), end: time(5, 0)}}),
    interview('ananya', 'Ananya Ghosh', 'Data Analyst', 'Technical round', 1, 14, ['Karan Malhotra'],
      [['Karan Malhotra', 'Strong SQL, weak stats, 3/5.']]),
    interview('imran', 'Imran Shaikh', 'Frontend SDE-1', 'Technical round', 2, 17, ['Farhan Qureshi'], [],
      {linkIssue: {at: time(2, 8), quote: 'Sir meeting link not working, kal kar sakte hain kya?'}}),
    interview('pooja', 'Pooja Verma', 'Data Analyst', 'HR round', 4, 10, ['Priyanka'], [],
      {deadline: {at: time(7, 9), precision: 'day', quote: 'I have a competing offer and need to respond by Monday.'}})
  ];
  const names = ['Aditi','Akash','Anish','Bhavna','Charu','Dev','Diya','Esha','Gauri','Harsh','Isha','Kabir',
    'Kavya','Manav','Meera','Naina','Nikhil','Omkar','Pranav','Rhea','Sana','Tara','Varun','Zoya'];
  const tracks = [
    ['Backend SDE-2','System design','Neha Singh','Explained database indexes and trade-offs clearly. Recommend advancing.'],
    ['Frontend SDE-1','Technical round','Mira','Diagnosed a rendering bug and explained the fix. Recommend advancing.'],
    ['Data Analyst','Case discussion','Karan Malhotra','Validated SQL joins and described missing data. Recommend advancing.'],
    ['Engineering Manager','Leadership round','Deepa Iyer','Described a specific coaching intervention and outcome. Recommend advancing.']
  ];
  names.forEach((name, index) => {
    const day = index % 5;
    const hour = [9, 10, 12, 13, 18][Math.floor(index / 5)];
    const [role, round, panelist, note] = tracks[index % tracks.length];
    const notes = Date.parse(time(day, hour + 1)) <= Date.parse(now) ? [[panelist, note]] : [];
    interviews.push(interview(name.toLowerCase(), name, role, round, day, hour, [panelist], notes));
  });
  return interviews;
}
