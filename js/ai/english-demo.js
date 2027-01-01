// Offline English responses. These are local templates, not online AI translations.
import * as store from '../store.js';
import { getWeek, weekProgress } from '../weekly.js';

export const EN_CRISIS = /\b(?:suicid(?:e|al)|kill myself|end my life|want to die|don't want to live|do not want to live|hurt myself|self[- ]harm|cut myself)\b/i;
export const EN_DIET_RISK = /\b(?:lose weight|weight loss|diet pills?|starv(?:e|ing|ation)|fasting|skip(?:ping)? (?:meal|breakfast|lunch|dinner)|purge|purging|throw up to|calorie deficit|restrict(?:ing)? food|too (?:thin|fat)|feel fat|am I fat|how to get thinner|overeat(?:ing)?)\b/i;
export function englishCrisisReply() {
  return "I'm really sorry you're feeling this way. Thank you for telling me. Please reach out to a trusted adult, friend or family member right now, and don't stay alone if you feel unsafe. If you are in immediate danger, contact your local emergency services.";
}
export function englishLocalAnswer(text = '') {
  const t = String(text);
  if (EN_CRISIS.test(t)) return englishCrisisReply();
  if (EN_DIET_RISK.test(t) || /\b(?:too many calories|how many calories (?:can|should)|burn off food|body image)\b/i.test(t)) return "Your health is about more than your weight or appearance. Rather than restricting food or trying to compensate with exercise, focus on nourishing meals, comfortable movement, and enough rest. If you have concerns about your weight or eating, ask a trusted adult or qualified healthcare professional.";
  if (/\b(?:privacy|private|data|upload|stored)\b/i.test(t)) return "Your records are stored on this device. When you use online AI, relevant information is sent to your selected AI provider. Recent weekly records are shared for analysis only when you confirm. Demo mode does not send requests to the AI provider.";
  if (/\b(?:points?|rewards?|redeem)\b/i.test(t)) return `You have ${store.getRewards().points} points. Completing your weekly habit goal earns one point, and you can redeem a custom reward for five points.`;
  if (/\b(?:weekly|this week|last week|week['’]?s goal)\b/i.test(t)) {
    const w = getWeek(), progress = weekProgress(w);
    if (!w.goal) return "Choose a health habit and a realistic number of days to complete it this week. Small, manageable steps are a great start.";
    return progress.earned ? "You completed your weekly goal! Keep going at a comfortable pace and choose a new goal next week." :
      `You have completed ${progress.done} of your ${progress.target} goal days. Keep going at a pace that feels comfortable; missing a day does not take away points.`;
  }
  if (/\b(?:chest pain|faint|injur(?:y|ed)|fever|dizzy|pain|unwell|sick|diabetes|blood pressure)\b/i.test(t)) return "I'm sorry you're not feeling well. Rest if you need to, and speak with a trusted adult or healthcare professional. If symptoms are severe or sudden, seek urgent medical care.";
  if (/\b(?:sleep|tired|bedtime|rest|exhausted)\b/i.test(t)) return "Try a comfortable bedtime routine, give yourself time to wind down, and make room for enough rest. How have you been sleeping lately?";
  if (/\b(?:breakfast|lunch|dinner|food|eat|meal|hungry|nutrition|protein|vegetables?)\b/i.test(t)) return "Try to enjoy regular, varied meals with foods that nourish you. Eat enough to feel satisfied, and don't feel you have to earn food through exercise. What kinds of food do you enjoy?";
  if (/\b(?:exercise|walk|workout|sport|jump rope|run|basketball|activity|move)\b/i.test(t)) return "Pick an activity that you enjoy and can do comfortably, such as walking, dancing, or playing with friends. Take breaks if you need them.";
  if (/\b(?:water|thirsty|drink|hydration)\b/i.test(t)) return "Keep drinking water according to your needs, especially when you're active or it's warm. Listen to how your body feels.";
  if (/\b(?:sad|stress(?:ed)?|anxious|upset|worried|lonely)\b/i.test(t)) return "I'm glad you told me. It's okay to take a break and be kind to yourself. Talking with someone you trust may also help.";
  if (/\b(?:hi|hello|hey|good morning|good evening|how are you)\b/i.test(t)) return "Hi! I'm your AI health coach, Xiao Jian. How are you feeling today? We can talk about healthy habits, activity, meals, or rest.";
  if (/\b(?:thanks|thank you)\b/i.test(t)) return "You're welcome! Small, steady steps are worth celebrating.";
  return null;
}
export function englishDemoReply(text) {
  return englishLocalAnswer(text) || "I'm here to help you build healthy habits. I'm in demo mode, so my answers are limited. Would you like to talk about sleep, meals, activity, or your weekly goal?";
}
