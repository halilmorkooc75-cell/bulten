export interface ScoreInput {
  /** Hikâyedeki kaynakların güven puanları (0-100). */
  trustScores: number[];
  /** Hikâyeyi anlatan farklı kayıt sayısı. */
  sourceCount: number;
  hnPoints?: number;
  githubStarsInPeriod?: number;
  /** LLM'in verdiği önem notu (1-5); özetlenmemiş hikâyede yok. */
  llmImportance?: number;
  ageHours: number;
}

/**
 * 0-100 arası önem puanı. Ağırlıklar bilerek basit tutuldu; editör panelindeki
 * sıralamayı gözlemleyip ayarlamak için tek yer burası.
 *
 * - Kaynak güveni: en güvenilir kaynağın puanının %35'i (en çok 35)
 * - Yaygınlık: her ek kaynak +8 (en çok 32)
 * - Hacker News puanı ve GitHub yıldız artışı: logaritmik (en çok 20 ve 15)
 * - LLM önem notu: not başına 6 (en çok 30)
 * - Tazelik: 72 saatlik yarı-ömürle azalır
 */
export function computeImportance(input: ScoreInput): number {
  const trust = Math.max(0, ...input.trustScores) * 0.35;
  const spread = Math.min(Math.max(input.sourceCount - 1, 0), 4) * 8;
  const hn = Math.min(Math.log10((input.hnPoints ?? 0) + 1) * 8, 20);
  const stars = Math.min(Math.log10((input.githubStarsInPeriod ?? 0) + 1) * 6, 15);
  const llm = input.llmImportance ? Math.min(Math.max(input.llmImportance, 1), 5) * 6 : 0;
  const freshness = Math.pow(0.5, Math.max(input.ageHours, 0) / 72);
  const score = (trust + spread + hn + stars + llm) * freshness;
  return Math.round(Math.min(score, 100) * 10) / 10;
}
