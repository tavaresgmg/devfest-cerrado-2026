// O gerador de QR só é baixado quando um QR aparece na tela
export async function qrSvg(text: string) {
	const { default: qrcode } = await import('qrcode-generator');
	const q = qrcode(0, 'M');
	q.addData(text);
	q.make();
	return q.createSvgTag({ cellSize: 6, margin: 24, scalable: true });
}

// O QR impresso aponta para o app: a câmera nativa do celular já abre a tela que valida o código
export const claimUrl = (code: string) => `${location.origin}/q/${code}`;
