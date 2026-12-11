import { assets } from '../assets/assets';

export function resolveImageSrc(image, backendUrl = '') {
    try {
        if (!image) return assets.logo;
        if (typeof image === 'string') {
            const lower = image.toLowerCase();
            if (
                lower.startsWith('http') ||
                lower.startsWith('/') ||
                lower.startsWith('data:') ||
                lower.includes('/assets/')
            ) {
                return image;
            }
            return `${backendUrl}/images/${image}`;
        }
        if (typeof image === 'object') {
            return image.default || String(image);
        }
        return assets.logo;
    } catch {
        return assets.logo;
    }
}
