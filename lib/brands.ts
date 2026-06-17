import { getCategory } from './categories';
import type { Currency } from './settings';
import type { Cycle } from './types';

export type Brand = {
  bg: string;
  letter?: string;
  icon?: string;
  domain?: string;
  logoUrls?: string[];
};

export type CatalogPlan = { name?: string; price: number; cycle: Cycle; cur: Currency };

export type Region = 'UA' | 'US' | 'EU';
export type RegionalPrice = { region: Region; price: number; cycle: Cycle; cur: Currency }; // region ≠ cur (e.g. UA Spotify billed in $)

/** Month the regional price snapshot was last hand-verified. Shown to the user. */
export const PRICES_AS_OF = '2026-06';

export type CatalogBrand = {
  name: string;
  match: string;
  domain: string;
  bg: string;
  letter?: string;
  icon?: string;
  category: string;
  /** Alternative spellings (e.g. Cyrillic) matched during search. */
  aliases?: string[];
  /** Known plans; the first is used to prefill price when picked. */
  plans?: CatalogPlan[];
  /** Curated, dated snapshot of the standard plan price per region (₴/$/€). Separate
   *  from `plans` so it never feeds the advisor's cheaper-plan lever. */
  regional?: RegionalPrice[];
  /** Links this brand to a how-to-cancel guide in lib/cancel-guides.ts. */
  cancelGuideId?: string;
};

export const BRAND_CATALOG: CatalogBrand[] = [
  { name: 'Netflix', match: 'netflix', domain: 'netflix.com', bg: '#E50914', letter: 'N', category: 'video', aliases: ['нетфлікс'], regional: [{ region: 'US', price: 19.99, cycle: 'monthly', cur: '$' }, { region: 'EU', price: 13.99, cycle: 'monthly', cur: '€' }], cancelGuideId: 'netflix' },
  { name: 'Disney+', match: 'disney', domain: 'disneyplus.com', bg: '#113CCF', letter: 'D', category: 'video', aliases: ['дісней'], cancelGuideId: 'disney' },
  { name: 'HBO Max', match: 'hbo', domain: 'max.com', bg: '#0046FF', letter: 'M', category: 'video' },
  { name: 'Max', match: 'max', domain: 'max.com', bg: '#0046FF', letter: 'M', category: 'video' },
  { name: 'Hulu', match: 'hulu', domain: 'hulu.com', bg: '#1CE783', letter: 'h', category: 'video' },
  { name: 'Prime Video', match: 'prime video', domain: 'primevideo.com', bg: '#00A8E1', letter: 'P', category: 'video' },
  { name: 'Paramount+', match: 'paramount', domain: 'paramountplus.com', bg: '#0064FF', letter: 'P', category: 'video' },
  { name: 'Peacock', match: 'peacock', domain: 'peacocktv.com', bg: '#111111', letter: 'P', category: 'video' },
  { name: 'Apple TV+', match: 'apple tv', domain: 'tv.apple.com', bg: '#111111', icon: 'tv', category: 'video' },
  { name: 'YouTube Premium', match: 'youtube', domain: 'youtube.com', bg: '#FF3B30', icon: 'logo-youtube', category: 'video', aliases: ['ютуб', 'юутб'], regional: [{ region: 'UA', price: 99, cycle: 'monthly', cur: '₴' }, { region: 'US', price: 15.99, cycle: 'monthly', cur: '$' }, { region: 'EU', price: 12.99, cycle: 'monthly', cur: '€' }], cancelGuideId: 'youtube' },
  { name: 'Crunchyroll', match: 'crunchyroll', domain: 'crunchyroll.com', bg: '#F47521', letter: 'C', category: 'video' },
  { name: 'MEGOGO', match: 'megogo', domain: 'megogo.net', bg: '#FF0A4B', letter: 'M', category: 'video', aliases: ['мегого'], plans: [{ name: 'Оптимальна', price: 199, cycle: 'monthly', cur: '₴' }], cancelGuideId: 'megogo' },
  { name: 'SWEET.TV', match: 'sweet', domain: 'sweet.tv', bg: '#7B2CBF', letter: 'S', category: 'video', aliases: ['світ тб', 'свит тв'], plans: [{ name: 'L', price: 200, cycle: 'monthly', cur: '₴' }], cancelGuideId: 'sweettv' },
  { name: 'DAZN', match: 'dazn', domain: 'dazn.com', bg: '#0F0F0F', letter: 'D', category: 'video' },
  { name: 'Spotify', match: 'spotify', domain: 'spotify.com', bg: '#1DB954', icon: 'musical-notes', category: 'music', aliases: ['спотіфай', 'спотифай'], regional: [{ region: 'US', price: 12.99, cycle: 'monthly', cur: '$' }, { region: 'UA', price: 4.99, cycle: 'monthly', cur: '$' }, { region: 'EU', price: 11.99, cycle: 'monthly', cur: '€' }], cancelGuideId: 'spotify' },
  { name: 'Apple Music', match: 'apple music', domain: 'apple.com', bg: '#FA2D48', icon: 'musical-note', category: 'music' },
  { name: 'YouTube Music', match: 'youtube music', domain: 'music.youtube.com', bg: '#FF0000', icon: 'logo-youtube', category: 'music' },
  { name: 'Deezer', match: 'deezer', domain: 'deezer.com', bg: '#A238FF', letter: 'D', category: 'music' },
  { name: 'Tidal', match: 'tidal', domain: 'tidal.com', bg: '#111111', letter: 'T', category: 'music' },
  { name: 'SoundCloud', match: 'soundcloud', domain: 'soundcloud.com', bg: '#FF5500', letter: 'S', category: 'music' },
  { name: 'Amazon Music', match: 'amazon music', domain: 'music.amazon.com', bg: '#00A8E1', letter: 'A', category: 'music' },
  { name: 'PlayStation Plus', match: 'playstation', domain: 'playstation.com', bg: '#0070D1', icon: 'logo-playstation', category: 'gaming' },
  { name: 'Xbox Game Pass', match: 'xbox', domain: 'xbox.com', bg: '#107C10', icon: 'logo-xbox', category: 'gaming' },
  { name: 'Nintendo Switch Online', match: 'nintendo', domain: 'nintendo.com', bg: '#E60012', letter: 'N', category: 'gaming' },
  { name: 'Steam', match: 'steam', domain: 'steampowered.com', bg: '#1B2838', letter: 'S', category: 'gaming' },
  { name: 'EA Play', match: 'ea play', domain: 'ea.com', bg: '#FF4747', letter: 'E', category: 'gaming' },
  { name: 'Ubisoft+', match: 'ubisoft', domain: 'ubisoft.com', bg: '#0098FF', letter: 'U', category: 'gaming' },
  { name: 'GeForce Now', match: 'geforce', domain: 'nvidia.com', bg: '#76B900', letter: 'G', category: 'gaming' },
  { name: 'Twitch', match: 'twitch', domain: 'twitch.tv', bg: '#9146FF', icon: 'logo-twitch', category: 'gaming' },
  { name: 'Discord Nitro', match: 'discord', domain: 'discord.com', bg: '#5865F2', icon: 'logo-discord', category: 'gaming' },
  { name: 'Roblox', match: 'roblox', domain: 'roblox.com', bg: '#E2231A', letter: 'R', category: 'gaming' },
  { name: 'ChatGPT Plus', match: 'chatgpt', domain: 'openai.com', bg: '#10A37F', icon: 'sparkles', category: 'work' },
  { name: 'OpenAI', match: 'openai', domain: 'openai.com', bg: '#10A37F', icon: 'sparkles', category: 'work' },
  { name: 'Claude', match: 'claude', domain: 'anthropic.com', bg: '#D97757', icon: 'sparkles', category: 'work' },
  { name: 'Midjourney', match: 'midjourney', domain: 'midjourney.com', bg: '#111111', letter: 'M', category: 'work' },
  { name: 'Notion', match: 'notion', domain: 'notion.so', bg: '#111111', letter: 'N', category: 'work' },
  { name: 'Figma', match: 'figma', domain: 'figma.com', bg: '#A259FF', letter: 'F', category: 'work' },
  { name: 'Slack', match: 'slack', domain: 'slack.com', bg: '#4A154B', letter: 'S', category: 'work' },
  { name: 'Zoom', match: 'zoom', domain: 'zoom.us', bg: '#2D8CFF', icon: 'videocam', category: 'work' },
  { name: 'Microsoft 365', match: 'microsoft', domain: 'microsoft.com', bg: '#0078D4', icon: 'logo-microsoft', category: 'work' },
  { name: 'Google Workspace', match: 'workspace', domain: 'google.com', bg: '#4285F4', icon: 'logo-google', category: 'work' },
  { name: 'Adobe Creative Cloud', match: 'adobe', domain: 'adobe.com', bg: '#FF0000', letter: 'A', category: 'work' },
  { name: 'Canva', match: 'canva', domain: 'canva.com', bg: '#00C4CC', letter: 'C', category: 'work' },
  { name: 'GitHub', match: 'github', domain: 'github.com', bg: '#24292E', icon: 'logo-github', category: 'work' },
  { name: 'LinkedIn Premium', match: 'linkedin', domain: 'linkedin.com', bg: '#0A66C2', icon: 'logo-linkedin', category: 'work' },
  { name: 'Grammarly', match: 'grammarly', domain: 'grammarly.com', bg: '#15C39A', letter: 'G', category: 'work' },
  { name: 'Trello', match: 'trello', domain: 'trello.com', bg: '#0079BF', letter: 'T', category: 'work' },
  { name: 'iCloud+', match: 'icloud', domain: 'icloud.com', bg: '#3B82F6', icon: 'cloud', category: 'cloud' },
  { name: 'Google One', match: 'google one', domain: 'one.google.com', bg: '#4285F4', icon: 'logo-google', category: 'cloud' },
  { name: 'Dropbox', match: 'dropbox', domain: 'dropbox.com', bg: '#0061FF', icon: 'logo-dropbox', category: 'cloud' },
  { name: 'OneDrive', match: 'onedrive', domain: 'microsoft.com', bg: '#0078D4', icon: 'cloud', category: 'cloud' },
  { name: 'Backblaze', match: 'backblaze', domain: 'backblaze.com', bg: '#E21E29', letter: 'B', category: 'cloud' },
  { name: 'pCloud', match: 'pcloud', domain: 'pcloud.com', bg: '#15A4FA', letter: 'p', category: 'cloud' },
  { name: 'Apple Fitness+', match: 'fitness', domain: 'apple.com', bg: '#FA2D48', icon: 'barbell', category: 'health' },
  { name: 'Strava', match: 'strava', domain: 'strava.com', bg: '#FC4C02', letter: 'S', category: 'health' },
  { name: 'Calm', match: 'calm', domain: 'calm.com', bg: '#2F5FE0', letter: 'C', category: 'health' },
  { name: 'Headspace', match: 'headspace', domain: 'headspace.com', bg: '#FF7E1D', letter: 'H', category: 'health' },
  { name: 'MyFitnessPal', match: 'myfitnesspal', domain: 'myfitnesspal.com', bg: '#0070FF', letter: 'M', category: 'health' },
  { name: 'Whoop', match: 'whoop', domain: 'whoop.com', bg: '#111111', letter: 'W', category: 'health' },
  { name: 'Peloton', match: 'peloton', domain: 'onepeloton.com', bg: '#181818', letter: 'P', category: 'health' },
  { name: 'Duolingo', match: 'duolingo', domain: 'duolingo.com', bg: '#58CC02', letter: 'D', category: 'education' },
  { name: 'Coursera', match: 'coursera', domain: 'coursera.org', bg: '#0056D2', letter: 'C', category: 'education' },
  { name: 'Udemy', match: 'udemy', domain: 'udemy.com', bg: '#A435F0', letter: 'U', category: 'education' },
  { name: 'Skillshare', match: 'skillshare', domain: 'skillshare.com', bg: '#00FF84', letter: 'S', category: 'education' },
  { name: 'Audible', match: 'audible', domain: 'audible.com', bg: '#F8991C', letter: 'a', category: 'education' },
  { name: 'Blinkist', match: 'blinkist', domain: 'blinkist.com', bg: '#1BB6FF', letter: 'B', category: 'education' },
  { name: 'Babbel', match: 'babbel', domain: 'babbel.com', bg: '#FF6F00', letter: 'B', category: 'education' },
  { name: 'MasterClass', match: 'masterclass', domain: 'masterclass.com', bg: '#E50914', letter: 'M', category: 'education' },
  { name: 'The New York Times', match: 'new york times', domain: 'nytimes.com', bg: '#111111', letter: 'N', category: 'news' },
  { name: 'Medium', match: 'medium', domain: 'medium.com', bg: '#111111', letter: 'M', category: 'news' },
  { name: 'The Economist', match: 'economist', domain: 'economist.com', bg: '#E3120B', letter: 'E', category: 'news' },
  { name: 'Patreon', match: 'patreon', domain: 'patreon.com', bg: '#FF424D', letter: 'P', category: 'news' },
  { name: 'Substack', match: 'substack', domain: 'substack.com', bg: '#FF6719', letter: 'S', category: 'news' },
  { name: 'WSJ', match: 'wsj', domain: 'wsj.com', bg: '#111111', letter: 'W', category: 'news' },
  { name: 'Amazon Prime', match: 'amazon', domain: 'amazon.com', bg: '#FF9900', icon: 'logo-amazon', category: 'other' },
  { name: '1Password', match: '1password', domain: '1password.com', bg: '#0094F5', icon: 'key', category: 'other' },
  { name: 'NordVPN', match: 'nordvpn', domain: 'nordvpn.com', bg: '#4687FF', icon: 'shield-checkmark', category: 'other' },
  { name: 'ExpressVPN', match: 'expressvpn', domain: 'expressvpn.com', bg: '#DA3940', icon: 'shield-checkmark', category: 'other' },
  { name: 'Surfshark', match: 'surfshark', domain: 'surfshark.com', bg: '#1EBFBF', icon: 'shield-checkmark', category: 'other' },
  { name: 'LastPass', match: 'lastpass', domain: 'lastpass.com', bg: '#D32D27', icon: 'key', category: 'other' },
  { name: 'Tinder', match: 'tinder', domain: 'tinder.com', bg: '#FE3C72', icon: 'flame', category: 'other' },
  { name: 'Bumble', match: 'bumble', domain: 'bumble.com', bg: '#FFC629', letter: 'B', category: 'other' },

  { name: 'Kyivstar TV', match: 'kyivstar', domain: 'kyivstar.ua', bg: '#1CB5E0', letter: 'K', category: 'video', aliases: ['київстар тб', 'киевстар'], plans: [{ name: 'Преміум', price: 149, cycle: 'monthly', cur: '₴' }], cancelGuideId: 'kyivstartv' },
  { name: 'Vodafone TV', match: 'vodafone tv', domain: 'vodafone.ua', bg: '#E60000', letter: 'V', category: 'video', aliases: ['водафон тб'], plans: [{ price: 99, cycle: 'monthly', cur: '₴' }], cancelGuideId: 'vodafonetv' },
  { name: 'lifecell', match: 'lifecell', domain: 'lifecell.ua', bg: '#1B1B1B', letter: 'l', category: 'other', aliases: ['лайфселл', 'лайф'] },
  { name: 'OLL.TV', match: 'oll', domain: 'oll.tv', bg: '#00A3FF', letter: 'O', category: 'video', aliases: ['олл тв'], plans: [{ price: 149, cycle: 'monthly', cur: '₴' }], cancelGuideId: 'olltv' },
  { name: 'Divan.TV', match: 'divan', domain: 'divan.tv', bg: '#FF6B00', letter: 'D', category: 'video', aliases: ['диван тв'] },
  { name: 'Setanta Sports', match: 'setanta', domain: 'setantasports.com', bg: '#0E7A4B', letter: 'S', category: 'video', aliases: ['сетанта'], plans: [{ price: 199, cycle: 'monthly', cur: '₴' }] },
  { name: 'Takflix', match: 'takflix', domain: 'takflix.com', bg: '#FF4081', letter: 'T', category: 'video', aliases: ['такфлікс'] },
  { name: 'Multiplex', match: 'multiplex', domain: 'multiplex.ua', bg: '#E2001A', letter: 'M', category: 'video', aliases: ['мультиплекс'] },
  { name: 'Rozetka', match: 'rozetka', domain: 'rozetka.com.ua', bg: '#00A046', letter: 'R', category: 'other', aliases: ['розетка'] },
  { name: 'Sport Life', match: 'sport life', domain: 'sportlife.ua', bg: '#E2001A', letter: 'S', category: 'health', aliases: ['спорт лайф', 'спортлайф'], plans: [{ price: 600, cycle: 'monthly', cur: '₴' }], cancelGuideId: 'sportlife' },
  { name: 'FitCurves', match: 'fitcurves', domain: 'fitcurves.org', bg: '#8E44AD', letter: 'F', category: 'health', aliases: ['фіткьорвс', 'фіт'], plans: [{ price: 900, cycle: 'monthly', cur: '₴' }] },
  { name: 'Vodafone', match: 'vodafone', domain: 'vodafone.ua', bg: '#E60000', letter: 'V', category: 'other', aliases: ['водафон'], plans: [{ name: 'Red', price: 250, cycle: 'monthly', cur: '₴' }] },

  { name: 'FACEIT', match: 'faceit', domain: 'faceit.com', bg: '#FF5500', letter: 'F', category: 'gaming' },
  { name: 'ESEA', match: 'esea', domain: 'esea.net', bg: '#0E4C92', letter: 'E', category: 'gaming' },
  { name: 'Battle.net', match: 'battle.net', domain: 'blizzard.com', bg: '#00AEFF', letter: 'B', category: 'gaming' },
  { name: 'Blizzard', match: 'blizzard', domain: 'blizzard.com', bg: '#00AEFF', letter: 'B', category: 'gaming' },
  { name: 'World of Warcraft', match: 'warcraft', domain: 'worldofwarcraft.com', bg: '#1A3A5C', letter: 'W', category: 'gaming' },
  { name: 'Epic Games', match: 'epic games', domain: 'epicgames.com', bg: '#2A2A2A', letter: 'E', category: 'gaming' },
  { name: 'GOG', match: 'gog', domain: 'gog.com', bg: '#86328A', letter: 'G', category: 'gaming' },
  { name: 'Humble Bundle', match: 'humble', domain: 'humblebundle.com', bg: '#CC2929', letter: 'H', category: 'gaming' },
  { name: 'Apple Arcade', match: 'apple arcade', domain: 'apple.com', bg: '#FA2D48', icon: 'game-controller', category: 'gaming' },
  { name: 'Minecraft', match: 'minecraft', domain: 'minecraft.net', bg: '#4C7E3F', letter: 'M', category: 'gaming' },
  { name: 'Fortnite Crew', match: 'fortnite', domain: 'fortnite.com', bg: '#2B0A60', letter: 'F', category: 'gaming' },

  { name: 'ESPN+', match: 'espn', domain: 'espn.com', bg: '#D50A0A', letter: 'E', category: 'video' },
  { name: 'MUBI', match: 'mubi', domain: 'mubi.com', bg: '#111111', letter: 'M', category: 'video' },
  { name: 'Shudder', match: 'shudder', domain: 'shudder.com', bg: '#E11A22', letter: 'S', category: 'video' },
  { name: 'BritBox', match: 'britbox', domain: 'britbox.com', bg: '#1D7EC1', letter: 'B', category: 'video' },
  { name: 'Sling TV', match: 'sling', domain: 'sling.com', bg: '#1A1A1A', letter: 'S', category: 'video' },
  { name: 'FuboTV', match: 'fubo', domain: 'fubo.tv', bg: '#E5402B', letter: 'F', category: 'video' },
  { name: 'Philo', match: 'philo', domain: 'philo.com', bg: '#5C2D91', letter: 'P', category: 'video' },
  { name: 'Nebula', match: 'nebula', domain: 'nebula.tv', bg: '#2B3A8C', letter: 'N', category: 'video' },
  { name: 'CuriosityStream', match: 'curiosity', domain: 'curiositystream.com', bg: '#1BA2C9', letter: 'C', category: 'video' },
  { name: 'Viaplay', match: 'viaplay', domain: 'viaplay.com', bg: '#ED1C24', letter: 'V', category: 'video' },
  { name: 'SkyShowtime', match: 'skyshowtime', domain: 'skyshowtime.com', bg: '#1F2A6E', letter: 'S', category: 'video' },
  { name: 'Rakuten Viki', match: 'viki', domain: 'viki.com', bg: '#179E8E', letter: 'V', category: 'video' },
  { name: 'iQIYI', match: 'iqiyi', domain: 'iqiyi.com', bg: '#00BE06', letter: 'i', category: 'video' },
  { name: 'WeTV', match: 'wetv', domain: 'wetv.vip', bg: '#FF7B00', letter: 'W', category: 'video' },
  { name: 'BBC iPlayer', match: 'iplayer', domain: 'bbc.co.uk', bg: '#A21A60', letter: 'B', category: 'video' },
  { name: 'YouTube TV', match: 'youtube tv', domain: 'tv.youtube.com', bg: '#FF0000', icon: 'logo-youtube', category: 'video' },

  { name: 'Pandora', match: 'pandora', domain: 'pandora.com', bg: '#224099', letter: 'P', category: 'music' },
  { name: 'iHeartRadio', match: 'iheart', domain: 'iheart.com', bg: '#C6002B', letter: 'i', category: 'music' },
  { name: 'Qobuz', match: 'qobuz', domain: 'qobuz.com', bg: '#111111', letter: 'Q', category: 'music' },
  { name: 'Napster', match: 'napster', domain: 'napster.com', bg: '#0098D8', letter: 'N', category: 'music' },
  { name: 'Bandcamp', match: 'bandcamp', domain: 'bandcamp.com', bg: '#1DA0C3', letter: 'B', category: 'music' },

  { name: 'Perplexity', match: 'perplexity', domain: 'perplexity.ai', bg: '#1FB8CD', icon: 'sparkles', category: 'work' },
  { name: 'Google Gemini', match: 'gemini', domain: 'gemini.google.com', bg: '#4285F4', icon: 'sparkles', category: 'work' },
  { name: 'Microsoft Copilot', match: 'copilot', domain: 'microsoft.com', bg: '#0078D4', icon: 'sparkles', category: 'work' },
  { name: 'Jasper', match: 'jasper', domain: 'jasper.ai', bg: '#FF7A59', letter: 'J', category: 'work' },
  { name: 'Obsidian', match: 'obsidian', domain: 'obsidian.md', bg: '#6C31E3', letter: 'O', category: 'work' },
  { name: 'Todoist', match: 'todoist', domain: 'todoist.com', bg: '#E44332', letter: 'T', category: 'work' },
  { name: 'Evernote', match: 'evernote', domain: 'evernote.com', bg: '#00A82D', letter: 'E', category: 'work' },
  { name: 'Asana', match: 'asana', domain: 'asana.com', bg: '#F06A6A', letter: 'A', category: 'work' },
  { name: 'Monday.com', match: 'monday', domain: 'monday.com', bg: '#FF3D57', letter: 'M', category: 'work' },
  { name: 'ClickUp', match: 'clickup', domain: 'clickup.com', bg: '#7B68EE', letter: 'C', category: 'work' },
  { name: 'Linear', match: 'linear', domain: 'linear.app', bg: '#5E6AD2', letter: 'L', category: 'work' },
  { name: 'Miro', match: 'miro', domain: 'miro.com', bg: '#050038', letter: 'M', category: 'work' },
  { name: 'Loom', match: 'loom', domain: 'loom.com', bg: '#625DF5', letter: 'L', category: 'work' },
  { name: 'Squarespace', match: 'squarespace', domain: 'squarespace.com', bg: '#111111', letter: 'S', category: 'work' },
  { name: 'Wix', match: 'wix', domain: 'wix.com', bg: '#0C6EFC', letter: 'W', category: 'work' },
  { name: 'WordPress', match: 'wordpress', domain: 'wordpress.com', bg: '#21759B', letter: 'W', category: 'work' },
  { name: 'Shopify', match: 'shopify', domain: 'shopify.com', bg: '#5E8E3E', letter: 'S', category: 'work' },
  { name: 'Webflow', match: 'webflow', domain: 'webflow.com', bg: '#4353FF', letter: 'W', category: 'work' },
  { name: 'Vercel', match: 'vercel', domain: 'vercel.com', bg: '#111111', letter: 'V', category: 'work' },
  { name: 'Netlify', match: 'netlify', domain: 'netlify.com', bg: '#0E7C86', letter: 'N', category: 'work' },
  { name: 'GitLab', match: 'gitlab', domain: 'gitlab.com', bg: '#FC6D26', letter: 'G', category: 'work' },
  { name: 'JetBrains', match: 'jetbrains', domain: 'jetbrains.com', bg: '#111111', letter: 'J', category: 'work' },
  { name: 'Replit', match: 'replit', domain: 'replit.com', bg: '#F26207', letter: 'R', category: 'work' },
  { name: 'Framer', match: 'framer', domain: 'framer.com', bg: '#0055FF', letter: 'F', category: 'work' },
  { name: 'Mailchimp', match: 'mailchimp', domain: 'mailchimp.com', bg: '#241C15', letter: 'M', category: 'work' },

  { name: 'AWS', match: 'aws', domain: 'aws.amazon.com', bg: '#FF9900', icon: 'cloud', category: 'cloud' },
  { name: 'Google Cloud', match: 'google cloud', domain: 'cloud.google.com', bg: '#4285F4', icon: 'cloud', category: 'cloud' },
  { name: 'Microsoft Azure', match: 'azure', domain: 'azure.microsoft.com', bg: '#0089D6', icon: 'cloud', category: 'cloud' },
  { name: 'MEGA', match: 'mega', domain: 'mega.io', bg: '#D9272E', letter: 'M', category: 'cloud' },
  { name: 'Box', match: 'box', domain: 'box.com', bg: '#0061D5', letter: 'B', category: 'cloud' },

  { name: 'Proton VPN', match: 'proton', domain: 'proton.me', bg: '#6D4AFF', icon: 'shield-checkmark', category: 'other' },
  { name: 'CyberGhost', match: 'cyberghost', domain: 'cyberghostvpn.com', bg: '#FFCC00', letter: 'C', category: 'other' },
  { name: 'Mullvad', match: 'mullvad', domain: 'mullvad.net', bg: '#294D73', letter: 'M', category: 'other' },
  { name: 'Bitwarden', match: 'bitwarden', domain: 'bitwarden.com', bg: '#175DDC', icon: 'key', category: 'other' },
  { name: 'Dashlane', match: 'dashlane', domain: 'dashlane.com', bg: '#0E353D', icon: 'key', category: 'other' },

  { name: 'Brilliant', match: 'brilliant', domain: 'brilliant.org', bg: '#1B1F3B', letter: 'B', category: 'education' },
  { name: 'Codecademy', match: 'codecademy', domain: 'codecademy.com', bg: '#1F4056', letter: 'C', category: 'education' },
  { name: 'DataCamp', match: 'datacamp', domain: 'datacamp.com', bg: '#05192D', letter: 'D', category: 'education' },
  { name: 'Pluralsight', match: 'pluralsight', domain: 'pluralsight.com', bg: '#F15B2A', letter: 'P', category: 'education' },
  { name: 'LinkedIn Learning', match: 'linkedin learning', domain: 'linkedin.com', bg: '#0A66C2', icon: 'logo-linkedin', category: 'education' },
  { name: 'Rosetta Stone', match: 'rosetta', domain: 'rosettastone.com', bg: '#007A33', letter: 'R', category: 'education' },
  { name: 'Busuu', match: 'busuu', domain: 'busuu.com', bg: '#0090FF', letter: 'B', category: 'education' },
  { name: 'Memrise', match: 'memrise', domain: 'memrise.com', bg: '#E8761A', letter: 'M', category: 'education' },
  { name: 'Khan Academy', match: 'khan', domain: 'khanacademy.org', bg: '#14BF96', letter: 'K', category: 'education' },
  { name: 'Kindle Unlimited', match: 'kindle', domain: 'amazon.com', bg: '#FF9900', letter: 'K', category: 'education' },
  { name: 'Scribd', match: 'scribd', domain: 'scribd.com', bg: '#1E7B85', letter: 'S', category: 'education' },

  { name: 'The Washington Post', match: 'washington', domain: 'washingtonpost.com', bg: '#111111', letter: 'W', category: 'news' },
  { name: 'The Guardian', match: 'guardian', domain: 'theguardian.com', bg: '#052962', letter: 'G', category: 'news' },
  { name: 'Bloomberg', match: 'bloomberg', domain: 'bloomberg.com', bg: '#111111', letter: 'B', category: 'news' },
  { name: 'Financial Times', match: 'financial times', domain: 'ft.com', bg: '#990F3D', letter: 'F', category: 'news' },
  { name: 'Reddit Premium', match: 'reddit', domain: 'reddit.com', bg: '#FF4500', icon: 'logo-reddit', category: 'news' },
  { name: 'Apple News+', match: 'apple news', domain: 'apple.com', bg: '#FA2D48', icon: 'newspaper', category: 'news' },

  { name: 'Fitbit Premium', match: 'fitbit', domain: 'fitbit.com', bg: '#00B0B9', icon: 'barbell', category: 'health' },
  { name: 'Garmin Connect+', match: 'garmin', domain: 'garmin.com', bg: '#007CC3', letter: 'G', category: 'health' },
  { name: 'Noom', match: 'noom', domain: 'noom.com', bg: '#1A1A1A', letter: 'N', category: 'health' },

  { name: 'Telegram Premium', match: 'telegram', domain: 'telegram.org', bg: '#229ED9', icon: 'paper-plane', category: 'other' },
  { name: 'X Premium', match: 'x premium', domain: 'x.com', bg: '#111111', letter: 'X', category: 'other' },
  { name: 'Snapchat+', match: 'snapchat', domain: 'snapchat.com', bg: '#1A1A1A', letter: 'S', category: 'other' },
  { name: 'Hinge', match: 'hinge', domain: 'hinge.co', bg: '#8B2FC9', letter: 'H', category: 'other' },
  { name: 'OkCupid', match: 'okcupid', domain: 'okcupid.com', bg: '#E5364B', letter: 'O', category: 'other' },
  { name: 'Walmart+', match: 'walmart', domain: 'walmart.com', bg: '#0071CE', letter: 'W', category: 'other' },
];

/**
 * Approximate standard *monthly* plan price for popular brands, in their billing
 * currency. Prices vary by country/plan and drift over time, so this is only a
 * hint used to prefill an empty price field — always fully editable by the user.
 */
const BRAND_PRICES: Record<string, { price: number; cur: Currency }> = {
  Netflix: { price: 15.49, cur: '$' },
  'Disney+': { price: 9.99, cur: '$' },
  'HBO Max': { price: 9.99, cur: '$' },
  Max: { price: 9.99, cur: '$' },
  'Prime Video': { price: 8.99, cur: '$' },
  'Apple TV+': { price: 9.99, cur: '$' },
  'YouTube Premium': { price: 13.99, cur: '$' },
  'Amazon Prime': { price: 14.99, cur: '$' },
  Spotify: { price: 11.99, cur: '$' },
  'Apple Music': { price: 10.99, cur: '$' },
  'YouTube Music': { price: 10.99, cur: '$' },
  'ChatGPT Plus': { price: 20, cur: '$' },
  Claude: { price: 20, cur: '$' },
  Notion: { price: 10, cur: '$' },
  Figma: { price: 12, cur: '$' },
  'Adobe Creative Cloud': { price: 59.99, cur: '$' },
  'Microsoft 365': { price: 9.99, cur: '$' },
  Grammarly: { price: 12, cur: '$' },
  'iCloud+': { price: 2.99, cur: '$' },
  'Google One': { price: 1.99, cur: '$' },
  Dropbox: { price: 11.99, cur: '$' },
  'PlayStation Plus': { price: 9.99, cur: '$' },
  'Xbox Game Pass': { price: 16.99, cur: '$' },
  'Nintendo Switch Online': { price: 3.99, cur: '$' },
  'Discord Nitro': { price: 9.99, cur: '$' },
  Duolingo: { price: 6.99, cur: '$' },
  Audible: { price: 14.95, cur: '$' },
  NordVPN: { price: 12.99, cur: '$' },
  '1Password': { price: 2.99, cur: '$' },
  'Telegram Premium': { price: 4.99, cur: '$' },
};

/** Resolve a typed name to its catalog entry (matching `match` + aliases). */
export function getCatalogBrand(name: string): CatalogBrand | undefined {
  const lower = name.trim().toLowerCase();
  if (!lower) return undefined;
  return BRAND_CATALOG.filter(
    (b) => lower.includes(b.match) || (b.aliases?.some((a) => lower.includes(a)) ?? false)
  ).sort((a, b) => b.match.length - a.match.length)[0];
}

/** Services that commonly offer a family/shared plan — for "can be split" hints. */
const SHAREABLE = new Set([
  'netflix', 'disney', 'hbo', 'max', 'spotify', 'apple music', 'youtube', 'youtube music',
  'prime video', 'apple tv', 'paramount', 'hulu', 'deezer', 'tidal', 'dazn',
  'google one', 'icloud', 'microsoft', 'nintendo', 'megogo', 'sweet', 'kyivstar',
]);

/** Whether a typed service name maps to a brand that usually has a shared plan. */
export function isShareable(name: string): boolean {
  const b = getCatalogBrand(name);
  return !!b && SHAREABLE.has(b.match);
}

export function getBrandPrice(name: string): { price: number; cur: Currency; cycle: Cycle } | undefined {
  const brand = getCatalogBrand(name);
  const plan = brand?.plans?.[0];
  if (plan) return { price: plan.price, cur: plan.cur, cycle: plan.cycle };
  const legacy = BRAND_PRICES[brand?.name ?? name.trim()];
  return legacy ? { price: legacy.price, cur: legacy.cur, cycle: 'monthly' } : undefined;
}

/** Curated regional snapshot for a service, or [] when we have none. */
export function getRegionalPrices(name: string): RegionalPrice[] {
  return getCatalogBrand(name)?.regional ?? [];
}

const REGION_BY_CURRENCY: Record<Currency, Region> = { '₴': 'UA', '$': 'US', '€': 'EU' };

/** The user's region, derived from their currency setting. `$` defaults to US. */
export function regionForCurrency(cur: Currency): Region {
  return REGION_BY_CURRENCY[cur];
}

/**
 * Curated price for a specific region. The returned `cur` may differ from the
 * region's usual currency (e.g. UA Spotify is billed in $). Falls back to
 * getBrandPrice() when there is no regional entry for that region.
 */
export function getBrandPriceForRegion(
  name: string,
  region: Region
): { price: number; cur: Currency; cycle: Cycle } | undefined {
  const hit = getRegionalPrices(name).find((r) => r.region === region);
  if (hit) return { price: hit.price, cur: hit.cur, cycle: hit.cycle };
  return getBrandPrice(name);
}

export function logoCandidates(domain: string): string[] {
  return [
    `https://www.google.com/s2/favicons?domain=${domain}&sz=128`,
    `https://icons.duckduckgo.com/ip3/${domain}.ico`,
  ];
}

function toBrand(c: CatalogBrand): Brand {
  return { bg: c.bg, letter: c.letter, icon: c.icon, domain: c.domain, logoUrls: logoCandidates(c.domain) };
}

export function getBrand(name: string, categoryId: string): Brand {
  const hit = getCatalogBrand(name);
  if (hit) return toBrand(hit);

  const letter = name.trim().charAt(0).toUpperCase() || '•';
  return { bg: getCategory(categoryId).color, letter };
}

export function searchBrands(query: string, limit = 8): CatalogBrand[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const starts = BRAND_CATALOG.filter(
    (b) =>
      b.name.toLowerCase().startsWith(q) ||
      b.match.startsWith(q) ||
      (b.aliases?.some((a) => a.startsWith(q)) ?? false)
  );
  const contains = BRAND_CATALOG.filter(
    (b) =>
      !starts.includes(b) &&
      (b.name.toLowerCase().includes(q) || b.match.includes(q) || (b.aliases?.some((a) => a.includes(q)) ?? false))
  );
  return [...starts, ...contains].slice(0, limit);
}
