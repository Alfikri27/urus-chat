import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DEFAULT_GEMINI_ENV_PATH = path.join(ROOT_DIR, 'secrets', 'gemini.env');
const DEFAULT_CHANNELS_SECRET_PATH = path.join(ROOT_DIR, 'secrets', 'channels.json');

const SENSITIVE_FIELDS = new Set([
  'accessToken',
  'appSecret',
  'verifyToken',
  'webhookSecret',
  'apiKey',
  'token',
  'pageAccessToken',
  'clientSecret',
]);

export function maskSecret(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('***')) return trimmed;
  if (trimmed.length <= 4) return '***';
  return `***${trimmed.slice(-4)}`;
}

export function parseEnvContent(content) {
  const result = {};
  if (!content || typeof content !== 'string') return result;
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    result[key] = val;
  }
  return result;
}

export function createEnvManager(options = {}) {
  const geminiEnvPath = options.geminiEnvPath || DEFAULT_GEMINI_ENV_PATH;
  const channelsSecretPath = options.channelsSecretPath || DEFAULT_CHANNELS_SECRET_PATH;

  function getGeminiApiKey() {
    if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) {
      return process.env.GEMINI_API_KEY.trim();
    }
    try {
      if (fs.existsSync(geminiEnvPath)) {
        const parsed = parseEnvContent(fs.readFileSync(geminiEnvPath, 'utf8'));
        if (parsed.GEMINI_API_KEY && parsed.GEMINI_API_KEY.trim()) {
          return parsed.GEMINI_API_KEY.trim();
        }
      }
    } catch {
      return '';
    }
    return '';
  }

  function hasGeminiKey() {
    return Boolean(getGeminiApiKey());
  }

  function readRawChannelCredentials() {
    const defaults = {
      whatsappCloud: {
        enabled: false,
        phoneNumberId: '',
        wabaId: '',
        accessToken: '',
        verifyToken: '',
        appSecret: '',
        displayNumber: '',
      },
      instagramDm: {
        enabled: false,
        accountId: '',
        username: '',
        accessToken: '',
        verifyToken: '',
      },
      facebookMessenger: {
        enabled: false,
        pageId: '',
        pageName: '',
        pageAccessToken: '',
        verifyToken: '',
      },
      webchat: {
        enabled: true,
        widgetTitle: 'Urus Chat Live Support',
        allowedOrigins: 'https://uruschat.id',
        webhookSecret: '',
        apiKey: '',
      },
      linkchat: {
        enabled: false,
        slug: 'urus-chat-cs',
        greeting: 'Halo! Silakan chat langsung bersama tim kami.',
        apiKey: '',
      },
      telegram: {
        enabled: false,
        botUsername: '@uruschat_bot',
        accessToken: '',
      },
      gmail: {
        enabled: false,
        email: 'support@uruschat.id',
        appSecret: '',
      },
    };
    try {
      if (!fs.existsSync(channelsSecretPath)) {
        return defaults;
      }
      const raw = JSON.parse(fs.readFileSync(channelsSecretPath, 'utf8'));
      const merged = { ...defaults };
      for (const key of Object.keys(defaults)) {
        if (raw && typeof raw[key] === 'object' && raw[key] !== null) {
          merged[key] = { ...defaults[key], ...raw[key] };
        }
      }
      return merged;
    } catch {
      return defaults;
    }
  }

  function maskChannelEntry(entry) {
    const masked = {};
    let hasSecret = false;
    for (const [k, v] of Object.entries(entry || {})) {
      if (SENSITIVE_FIELDS.has(k)) {
        const strVal = typeof v === 'string' ? v.trim() : '';
        if (strVal) hasSecret = true;
        masked[k] = maskSecret(strVal);
      } else {
        masked[k] = v;
      }
    }
    masked.hasSecret = hasSecret;
    return masked;
  }

  function getMaskedChannelCredentials() {
    const raw = readRawChannelCredentials();
    const masked = {};
    for (const [channelKey, entry] of Object.entries(raw)) {
      masked[channelKey] = maskChannelEntry(entry);
    }
    return masked;
  }

  function saveChannelCredentials(channelKey, patch) {
    const raw = readRawChannelCredentials();
    if (!Object.prototype.hasOwnProperty.call(raw, channelKey)) {
      throw new Error(`Saluran kredensial tidak dikenal: ${channelKey}`);
    }
    const current = raw[channelKey];
    const next = { ...current };
    for (const [k, v] of Object.entries(patch || {})) {
      if (k === 'hasSecret') continue;
      if (SENSITIVE_FIELDS.has(k)) {
        if (typeof v === 'string' && v.trim().startsWith('***')) {
          continue;
        }
        next[k] = typeof v === 'string' ? v.trim() : '';
      } else if (k === 'enabled') {
        next[k] = Boolean(v);
      } else if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        next[k] = v;
      }
    }
    raw[channelKey] = next;
    fs.mkdirSync(path.dirname(channelsSecretPath), { recursive: true });
    fs.writeFileSync(channelsSecretPath, JSON.stringify(raw, null, 2), 'utf8');
    return maskChannelEntry(next);
  }

  return {
    getGeminiApiKey,
    hasGeminiKey,
    getMaskedChannelCredentials,
    saveChannelCredentials,
    maskSecret,
  };
}

export const defaultEnv = createEnvManager();
