// Voice input needs an explicit browser-recognition locale. Reply language follows the message instead.
import { getSettings, setSettings, getChat } from './store.js';

export const SPEECH_LANGUAGES = {
  'zh-TW':'中文（繁體）', 'en-US':'English', 'ja-JP':'日本語', 'ko-KR':'한국어',
  'es-ES':'Español', 'fr-FR':'Français', 'de-DE':'Deutsch', 'it-IT':'Italiano',
  'pt-BR':'Português', 'vi-VN':'Tiếng Việt', 'id-ID':'Bahasa Indonesia',
  'th-TH':'ไทย', 'ar-SA':'العربية', 'ru-RU':'Русский', 'hi-IN':'हिन्दी',
};
const LATIN_HINTS = [
  ['vi-VN', /[ăđơưếệễềểắặấậẫầẩộớợỡờởứựữừửịọủ]|\b(?:xin chào|cảm ơn|tôi|không|bạn)\b/iu],
  ['es-ES', /[¿¡]|\b(?:hola|gracias|cómo|estoy|quiero|buenos días|necesito|puedo|salud|comer)\b/iu],
  ['fr-FR', /\b(?:bonjour|merci|comment|santé|je suis|je veux|je peux|vous|aujourd'hui|manger|sommeil)\b/iu],
  ['de-DE', /\b(?:hallo|danke|ich|wie geht|gesundheit|möchte|kann ich|guten morgen|schlafen)\b/iu],
  ['it-IT', /\b(?:ciao|grazie|come stai|vorrei|posso|buongiorno|salute|mangiare)\b/iu],
  ['pt-BR', /\b(?:olá|obrigad[oa]|como vai|saúde|preciso|gostaria|bom dia|não|você)\b/iu],
  ['id-ID', /\b(?:terima kasih|selamat|apa kabar|saya|kamu|bagaimana|kesehatan|makan)\b/iu],
];
const EN_HINTS = /\b(?:hello|hi|hey|thanks|thank you|how|what|why|when|where|can i|could i|i am|i'm|i feel|i want|i need|my|your|please|good morning|good night|sleep|exercise|health|water|today)\b/i;
export function detectLanguage(text, fallback = 'zh-TW') {
  const clean = String(text || '').replace(/https?:\/\/\S+/g, '').replace(/\b(?:AI|BMI|API|BMR|TDEE|kg|cm|kcal)\b/gi, '');
  if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(clean)) return 'ja-JP';
  if (/\p{Script=Hangul}/u.test(clean)) return 'ko-KR';
  if (/\p{Script=Thai}/u.test(clean)) return 'th-TH';
  if (/\p{Script=Arabic}/u.test(clean)) return 'ar-SA';
  if (/\p{Script=Cyrillic}/u.test(clean)) return 'ru-RU';
  if (/\p{Script=Devanagari}/u.test(clean)) return 'hi-IN';
  const han = (clean.match(/\p{Script=Han}/gu) || []).length;
  const words = clean.match(/\p{Script=Latin}+(?:['’]\p{Script=Latin}+)?/gu) || [];
  if (han && !(words.length >= 2 && words.length > han)) return 'zh-TW';
  if (words.length) {
    for (const [locale, pattern] of LATIN_HINTS) if (pattern.test(clean)) return locale;
    if (EN_HINTS.test(clean)) return 'en-US';
    return fallback && fallback !== 'zh-TW' && Object.hasOwn(SPEECH_LANGUAGES, fallback) ? fallback : 'en-US';
  }
  return han ? 'zh-TW' : fallback;
}
export function languageForMessages(messages, fallback = 'zh-TW') {
  for (const m of [...messages].reverse()) {
    if (m.role !== 'user' || typeof m.content !== 'string') continue;
    const lang = detectLanguage(m.content, '');
    if (lang) return lang;
  }
  return fallback;
}
export function getSpeechLanguage() {
  const saved = getSettings().speechLanguage;
  if (Object.hasOwn(SPEECH_LANGUAGES, saved)) return saved;
  return languageForMessages(getChat(), 'zh-TW');
}
export function setSpeechLanguage(lang) {
  if (!Object.hasOwn(SPEECH_LANGUAGES, lang)) return;
  setSettings({ ...getSettings(), speechLanguage: lang });
}

// Without a connected AI, other languages get a transparent local status message.
const OFFLINE = {
  'ja-JP':'現在はデモモードです。この言語で会話するには、オンラインAIに接続してください。',
  'ko-KR':'현재 데모 모드입니다. 이 언어로 대화하려면 온라인 AI에 연결해 주세요.',
  'es-ES':'Estoy en modo de demostración. Conecta la IA en línea para conversar en este idioma.',
  'fr-FR':'Je suis en mode démonstration. Connecte l’IA en ligne pour discuter dans cette langue.',
  'de-DE':'Ich bin im Demomodus. Verbinde die Online-KI, um in dieser Sprache zu sprechen.',
  'it-IT':'Sono in modalità demo. Connetti l’IA online per conversare in questa lingua.',
  'pt-BR':'Estou no modo de demonstração. Conecte a IA online para conversar neste idioma.',
  'vi-VN':'Hiện đang ở chế độ thử nghiệm. Hãy kết nối AI trực tuyến để trò chuyện bằng ngôn ngữ này.',
  'id-ID':'Saya dalam mode demo. Hubungkan AI online untuk berbicara dalam bahasa ini.',
  'th-TH':'ขณะนี้อยู่ในโหมดสาธิต โปรดเชื่อมต่อ AI ออนไลน์เพื่อสนทนาในภาษานี้',
  'ar-SA':'أنا في الوضع التجريبي. اتصل بالذكاء الاصطناعي عبر الإنترنت للمحادثة بهذه اللغة.',
  'ru-RU':'Сейчас я в демонстрационном режиме. Подключите ИИ онлайн для общения на этом языке.',
  'hi-IN':'अभी डेमो मोड है। इस भाषा में बातचीत के लिए ऑनलाइन AI से जुड़ें।',
};
export const offlineLanguageReply = language => OFFLINE[language] || 'Connect online AI to chat in this language.';
const GREETINGS = {
  'ja-JP':'こんにちは、小健です。今日はどんな気分ですか？',
  'ko-KR':'안녕하세요, 샤오젠입니다. 오늘 기분이 어떠세요?',
  'es-ES':'Hola, soy Xiao Jian. ¿Cómo te sientes hoy?',
  'fr-FR':'Bonjour, je suis Xiao Jian. Comment te sens-tu aujourd’hui ?',
  'de-DE':'Hallo, ich bin Xiao Jian. Wie geht es dir heute?',
  'it-IT':'Ciao, sono Xiao Jian. Come ti senti oggi?',
  'pt-BR':'Olá, sou Xiao Jian. Como você está hoje?',
  'vi-VN':'Xin chào, tôi là Xiao Jian. Hôm nay bạn cảm thấy thế nào?',
  'id-ID':'Halo, saya Xiao Jian. Bagaimana perasaanmu hari ini?',
  'th-TH':'สวัสดี ฉันชื่อเสี่ยวเจี้ยน วันนี้คุณรู้สึกอย่างไรบ้าง',
  'ar-SA':'مرحبًا، أنا شياو جيان. كيف تشعر اليوم؟',
  'ru-RU':'Привет, я Сяо Цзянь. Как ты сегодня себя чувствуешь?',
  'hi-IN':'नमस्ते, मैं श्याओ जियान हूँ। आज आप कैसा महसूस कर रहे हैं?',
};
export const languageGreeting = language => GREETINGS[language] || 'Hello! How are you feeling today?';
