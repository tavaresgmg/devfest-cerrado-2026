// Só no servidor: tokens dos QR e gabaritos dos quizzes.
// Tokens são aleatórios para não serem adivinhados a partir do bundle do app.

export type CodeInfo =
	| { kind: 'mascote'; mascot: string }
	| { kind: 'estande'; stand: string }
	| { kind: 'sessao'; session: string }
	| { kind: 'espaco'; space: string }
	| { kind: 'mentoria'; mentorship: string }
	| { kind: 'sorteio' }
	| { kind: 'fim' }
	| { kind: 'feedback' };

export const CODES: Record<string, CodeInfo> = {
	'm-lobo-x7k2': { kind: 'mascote', mascot: 'lobo' },
	'm-tatu-q3p9': { kind: 'mascote', mascot: 'tatu' },
	'm-seri-v8n4': { kind: 'mascote', mascot: 'seriema' },
	'm-arar-c2w6': { kind: 'mascote', mascot: 'arara' },
	'm-tama-j5r1': { kind: 'mascote', mascot: 'tamandua' },
	'm-pequ-h9d3': { kind: 'mascote', mascot: 'pequi' },
	'm-cria-gt26': { kind: 'mascote', mascot: 'criador' },
	'e-gdg-4k8m': { kind: 'estande', stand: 'gdg' },
	'e-wtm-7p2q': { kind: 'estande', stand: 'wtm' },
	'e-flt-1z9x': { kind: 'estande', stand: 'flutter' },
	'e-wmdg-8d426fb485': { kind: 'estande', stand: 'wmdg' },
	'e-fiap-28446cb2d9': { kind: 'estande', stand: 'fiap' },
	'e-senai-2b6eca815a': { kind: 'estande', stand: 'senai' },
	'e-robotica-4c9180b9b2': { kind: 'estande', stand: 'robotica' },
	'e-portera-472e758732': { kind: 'estande', stand: 'portera' },
	'e-credenciamento-1fbec50387': { kind: 'estande', stand: 'credenciamento' },
	'x-loja-5t2n': { kind: 'espaco', space: 'lojinha' },
	'x-ment-8w4c': { kind: 'espaco', space: 'mentorias' },
	// Só entra no sorteio; o do encerramento também entra e ainda pontua
	'sorteio-dfc26-k4': { kind: 'sorteio' },
	'fim-dfc26-b7': { kind: 'fim' },
	// Link na mensagem de confirmação do formulário de feedback: /q/fb-dfc26-r8
	'fb-dfc26-r8': { kind: 'feedback' }
};

// Índice da resposta certa de cada pergunta, na ordem do quiz em content.ts
export const QUIZ_KEYS: Record<string, number[]> = {
	s03: [0, 1],
	s04: [1, 0, 1],
	s05: [2, 0],
	s11: [1, 2]
};
