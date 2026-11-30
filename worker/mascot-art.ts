import art2016 from './mascot-art/2016.webp';
import art2017 from './mascot-art/2017.webp';
import art2018 from './mascot-art/2018.webp';
import art2022 from './mascot-art/2022.webp';
import art2023 from './mascot-art/2023.webp';
import art2024 from './mascot-art/2024.webp';
import lobo from './mascot-art/2025.webp';
import tatu from './mascot-art/2026.1.webp';
import tatuRolling from './mascot-art/2026.2.webp';
import onca from './mascot-art/onca.webp';
import { REGULAR_MASCOT_IDS } from '../src/lib/content';

const collectibles = new Map([
	['tatu', tatu], ['lobo', lobo], ['arara', art2024], ['pequi', art2023],
	['tamandua', art2022], ['seriema', art2016]
]);
const archive = new Map([
	['2016', art2016], ['2017', art2017], ['2018', art2018],
	['2022', art2022], ['2023', art2023], ['2024', art2024], ['onca', onca]
]);

export function mascotArtwork(id: string) {
	if (id === 'tatu-2') return { bytes: tatuRolling, required: ['tatu'] };
	const collectible = collectibles.get(id);
	if (collectible) return { bytes: collectible, required: [id] };
	const edition = archive.get(id);
	if (edition) return { bytes: edition, required: REGULAR_MASCOT_IDS };
}
