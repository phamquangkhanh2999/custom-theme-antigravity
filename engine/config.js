'use strict';

// Pure, dependency-free schema used by Node and embedded into the browser payload.
function normalizeThemeConfig(value, themeKeys = []) {
    const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    const fallback = themeKeys.includes('Midnight Obsidian') ? 'Midnight Obsidian' : (themeKeys[0] || 'Default');
    const theme = (name, other) => typeof name === 'string' && themeKeys.includes(name) ? name : other;
    const number = (name, initial, low, high) => {
        const raw = source[name];
        const n = typeof raw === 'number' || (typeof raw === 'string' && raw.trim()) ? Number(raw) : NaN;
        return Number.isFinite(n) ? Math.min(high, Math.max(low, Math.round(n))) : initial;
    };
    const asset = (name, avatar = false) => {
        const raw = source[name];
        if (typeof raw !== 'string' || raw.length > 12 * 1024 * 1024) return '';
        const text = raw.trim();
        if (!text || (avatar && text === 'none')) return text;
        if (/["\\\r\n]/.test(text)) return '';
        return /^(https?:\/\/|data:image\/(png|jpe?g|webp|gif|avif|svg\+xml)[;,])/i.test(text) ? text : '';
    };
    const themeName = theme(source.themeName, fallback);
    return {
        themeName,
        bubbleName: theme(source.bubbleName, themeName),
        inputStyle: ['sync', 'double_gold', 'glass', 'minimal'].includes(source.inputStyle) ? source.inputStyle : 'sync',
        dimming: number('dimming', 69, 15, 92),
        wpEnabled: source.wpEnabled === false || source.wpEnabled === 'false' ? false : true,
        customWp: asset('customWp'),
        userAvatar: asset('userAvatar', true),
        agentAvatar: asset('agentAvatar', true),
        glassBlur: number('glassBlur', 3, 0, 16),
        avatarSize: number('avatarSize', 32, 22, 52),
        avatarRadius: number('avatarRadius', 50, 0, 50),
    };
}

module.exports = normalizeThemeConfig;
