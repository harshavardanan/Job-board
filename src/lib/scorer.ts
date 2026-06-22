import type { Profile, ScoreResult } from "./types";

export function scorePosting(
  title: string,
  description: string,
  profile: Profile
): ScoreResult {
  const combined = `${title} ${description}`.toLowerCase();

  for (const phrase of profile.exclude_if) {
    if (combined.includes(phrase.toLowerCase())) {
      return { score: 0, matchedRole: null, matchedSkills: [] };
    }
  }

  let rolePoints = 0;
  let matchedRole: string | null = null;
  for (const role of profile.target_roles) {
    if (title.toLowerCase().includes(role.toLowerCase())) {
      rolePoints = 50;
      matchedRole = role;
      break;
    }
  }

  const matchedSkills: string[] = [];
  for (const skill of profile.core_skills) {
    if (combined.includes(skill.toLowerCase())) {
      matchedSkills.push(skill);
    }
  }
  const skillPoints = profile.core_skills.length > 0
    ? (matchedSkills.length / profile.core_skills.length) * 50
    : 0;

  return {
    score: Math.round(rolePoints + skillPoints),
    matchedRole,
    matchedSkills,
  };
}
