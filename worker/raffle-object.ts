import { DurableObject } from 'cloudflare:workers';
import type { Env } from './env';

// Um objeto só para o evento inteiro: guarda os WebSockets abertos na tela do sorteio (com hibernação) e repassa os avisos.
export class Raffle extends DurableObject<Env> {
	constructor(ctx: DurableObjectState, env: Env) {
		super(ctx, env);
		ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
	}

	private signalStaff() {
		for (const socket of this.ctx.getWebSockets('staff')) {
			const { expires } = socket.deserializeAttachment() as { expires: number };
			try {
				if (expires <= Date.now()) socket.close(1008, 'Sessão encerrada');
				else socket.send('refresh');
			} catch {}
		}
	}

	async fetch(req: Request) {
		const url = new URL(req.url);
		if (url.pathname === '/say') {
			const msg = (await req.json()) as { t: string; winners?: { uid: number; nick: string }[] };
			if (msg.t !== 'ping') this.signalStaff();
			if (msg.t === 'entry') return Response.json({ online: 0 });
			const participants = this.ctx.getWebSockets().filter((ws) => {
				return Number.isInteger((ws.deserializeAttachment() as { uid?: number } | null)?.uid);
			});
			const winners = new Map(msg.winners?.map(w => [w.uid, w.nick]));
			if (msg.t !== 'ping') for (const ws of participants) {
				const uid = (ws.deserializeAttachment() as { uid: number }).uid;
				const out = msg.t === 'draw' ? { t: 'draw', won: winners.has(uid), nick: winners.get(uid) ?? msg.winners?.[0]?.nick, ...(winners.size > 1 ? { count: winners.size } : {}) } : { t: msg.t };
				try { ws.send(JSON.stringify(out)); } catch {}
			}
			return Response.json({ online: new Set(participants.map((ws) => (ws.deserializeAttachment() as { uid: number }).uid)).size });
		}
		const pair = new WebSocketPair();
		if (url.pathname === '/staff/ws') {
			this.ctx.acceptWebSocket(pair[1], ['staff']);
			pair[1].serializeAttachment({ expires: Number(url.searchParams.get('expires')) });
		} else {
			this.ctx.acceptWebSocket(pair[1]);
			pair[1].serializeAttachment({ uid: Number(url.searchParams.get('uid')) });
			this.signalStaff();
		}
		return new Response(null, { status: 101, webSocket: pair[0] });
	}
	webSocketClose(ws: WebSocket, code: number) {
		try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch {}
		if (Number.isInteger((ws.deserializeAttachment() as { uid?: number } | null)?.uid)) this.signalStaff();
	}
}
