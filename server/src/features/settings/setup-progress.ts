export interface SetupProgressSummary {
  completed: number;
  total: number;
  percent: number;
  steps: {
    fridgeCreated: boolean;
    lineLinked: boolean;
    hasDevices: boolean;
    hasFamilyOrKey: boolean;
  };
}

/**
 * Endowed Progress (Psychology Ch. 19): Step 1 (fridgeCreated) starts pre-filled
 * so owners always begin partway into setup rather than staring at 0%.
 */
export function computeSetupProgress(input: {
  lineLinked: boolean;
  hasDevices: boolean;
  memberCount: number;
  hasGeminiKey: boolean;
}): SetupProgressSummary {
  const steps = {
    fridgeCreated: true,
    lineLinked: input.lineLinked,
    hasDevices: input.hasDevices,
    hasFamilyOrKey: input.memberCount > 1 || input.hasGeminiKey,
  };
  const completed =
    1 +
    (steps.lineLinked ? 1 : 0) +
    (steps.hasDevices ? 1 : 0) +
    (steps.hasFamilyOrKey ? 1 : 0);
  return {
    completed,
    total: 4,
    percent: Math.round((completed / 4) * 100),
    steps,
  };
}
