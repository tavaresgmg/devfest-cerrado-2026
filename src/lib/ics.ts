import { EVENT, SPEAKERS, type Session } from './content';

const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const escText = (s: string) => s.replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');

// Agenda como .ics com alarme 10 min antes; abre direto no Calendário do iPhone e do Android
export function agendaIcs(sessions: Session[]) {
	const now = stamp(Date.now());
	const events = sessions.map((s) => {
		const who = s.sp.map((id) => SPEAKERS[id].name).join(', ');
		return [
			'BEGIN:VEVENT',
			`UID:${s.id}@devfestcerrado`,
			`DTSTAMP:${now}`,
			`DTSTART:${stamp(EVENT.dayStart + s.start * 60000)}`,
			`DTEND:${stamp(EVENT.dayStart + s.end * 60000)}`,
			`SUMMARY:${escText(s.title)}`,
			`LOCATION:${escText(`${s.room}, DevFest Cerrado`)}`,
			`DESCRIPTION:${escText([who, s.desc].filter(Boolean).join('\n'))}`,
			'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escText(s.title)}`, 'TRIGGER:-PT10M', 'END:VALARM',
			'END:VEVENT'
		].join('\r\n');
	});
	return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//DevFest Cerrado//App//PT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:DevFest Cerrado', ...events, 'END:VCALENDAR', ''].join('\r\n');
}
